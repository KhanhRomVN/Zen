/**
 * ------------------------------------------------------------------
 * useMessageParsing
 * ------------------------------------------------------------------
 * Parse danh sách message của chat thành ParsedResponse với cache nhiều
 * tầng để giữ tham chiếu ổn định và giảm parse lại khi streaming.
 *
 * Main features:
 * - Parse tăng dần: chỉ parse message mới khi các message cũ không đổi
 * - Cache kết quả parse theo (toolFormat, input parse) có giới hạn, cache object theo tham chiếu message
 * - Luôn parse mới message assistant đang streaming
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { DEFAULT_TOOL_FORMAT } from '@/shared/types/tool-format';
import type { ToolFormat } from '@/shared/types/tool-format';
import { useMemo, useRef } from "react";

// ── Utils ──
import { parseAIResponse } from "../../processing/parsers/response/response.parser";

// ── Types ──
import { Message } from "../../types/chat/message.types";

// ─── Hook ───────────────────────────────────────────────────────────────
const PARSE_CACHE_LIMIT = 500;

/**
 * Hook to parse messages with advanced caching for performance optimization
 */
export const useMessageParsing = (
  messages: Message[],
  isStreaming: boolean,
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
) => {
  // Parse cache — reuse results across renders, avoiding redundant re-parses
  // when only unrelated state changes (same messages array, same content).
  const parseCacheRef = useRef<Map<string, ReturnType<typeof parseAIResponse>>>(
    new Map(),
  );

  // Giữ tham chiếu ổn định cho message đã parse: khóa theo chính object message,
  // dùng lại khi cùng message và cùng kết quả parse. WeakMap tự giải phóng theo message.
  const parsedMessageObjectCacheRef = useRef(
    new WeakMap<Message, { parsed: ReturnType<typeof parseAIResponse>; obj: any }>(),
  );
  const lastStreamingParseRef = useRef<{
    messageId: string;
    contentLength: number;
    parsed: ReturnType<typeof parseAIResponse>;
  } | null>(null);

  //   Track last parsed messages to enable incremental updates
  const lastParsedLengthRef = useRef(0);
  const lastParsedResultRef = useRef<any[]>([]);
  const lastMessagesRef = useRef<Message[]>([]); // Track previous messages array for comparison

  const parsedMessages = useMemo(() => {
    const _startTime = performance.now();
    const cache = parseCacheRef.current;
    const lastStreaming = lastStreamingParseRef.current;

    // PERF OPTIMIZATION: Incremental parsing with stable references
    // CRITICAL FIX: Check if messages array only GREW (new messages added)
    // We DON'T compare content because the last message might be streaming (content changes)
    // We only check if existing message IDs match → same messages, just potentially updated content
    const messagesOnlyGrew =
      messages.length >= lastParsedLengthRef.current &&
      lastParsedResultRef.current.length > 0;

    // For non-streaming messages, check if they're identical to previous render
    const existingMessagesUnchanged =
      messagesOnlyGrew &&
      messages.slice(0, lastParsedLengthRef.current).every(
        (msg, i) => msg === lastMessagesRef.current[i], // Same object reference = unchanged
      );

    let result: any[];

    if (existingMessagesUnchanged) {
      //   Reuse ALL previous parsed message objects (stable references!)
      const reusedMessages = lastParsedResultRef.current.slice(
        0,
        lastParsedLengthRef.current,
      );

      // Only parse new messages (or re-parse if last message is streaming)
      const newMessages = messages.slice(lastParsedLengthRef.current);
      const newParsed = newMessages.map((msg: Message, index: number) => {
        const globalIndex = lastParsedLengthRef.current + index;
        const isLastMessage = globalIndex === messages.length - 1;
        const isAssistantStreaming =
          isLastMessage && msg.role === "assistant" && isStreaming;

        return parseMessageWithCache(
          msg,
          isAssistantStreaming,
          cache,
          lastStreaming,
        );
      });

      result = [...reusedMessages, ...newParsed];
    } else if (messagesOnlyGrew && !existingMessagesUnchanged) {
      // Messages grew but some existing messages changed (e.g., clickedActions updated)
      // Re-parse ALL but try to use object cache for unchanged ones
      result = messages.map((msg: Message, index: number) => {
        const isLastMessage = index === messages.length - 1;
        const isAssistantStreaming =
          isLastMessage && msg.role === "assistant" && isStreaming;

        return parseMessageWithCache(
          msg,
          isAssistantStreaming,
          cache,
          lastStreaming,
        );
      });
    } else {
      result = messages.map((msg: Message, index: number) => {
        const isLastMessage = index === messages.length - 1;
        const isAssistantStreaming =
          isLastMessage && msg.role === "assistant" && isStreaming;

        return parseMessageWithCache(
          msg,
          isAssistantStreaming,
          cache,
          lastStreaming,
        );
      });
    }

    // Clear streaming ref when no longer streaming
    if (!isStreaming) {
      lastStreamingParseRef.current = null;
    }

    // Cache result and messages for next incremental update
    lastParsedLengthRef.current = messages.length;
    lastParsedResultRef.current = result;
    lastMessagesRef.current = messages; // Store current messages array for next comparison

    return result;
  }, [messages, isStreaming, toolFormat]);

  // Helper function to parse a single message with caching
  function parseMessageWithCache(
    msg: Message,
    isAssistantStreaming: boolean,
    cache: Map<string, ReturnType<typeof parseAIResponse>>,
    lastStreaming: typeof lastStreamingParseRef.current,
  ) {
    // Use rawResponse if available (contains thinking tags), fallback to content
    const contentToParse = msg.rawResponse || msg.content;

    // STREAMING FIX: Always parse fresh for streaming messages to ensure
    // letter-by-letter animation works. No cache optimization during streaming.
    if (isAssistantStreaming) {
      const parsed = parseAIResponse(contentToParse, toolFormat);
      lastStreamingParseRef.current = {
        messageId: msg.id,
        contentLength: msg.content.length,
        parsed,
      };
      return { ...msg, parsed };
    }

    // Key phản ánh đúng input của parser và toolFormat
    const parseKey = `${toolFormat}\u0000${contentToParse}`;
    let parsed = cache.get(parseKey);
    if (parsed) {
      cache.delete(parseKey);
    } else {
      parsed = parseAIResponse(contentToParse, toolFormat);
    }
    cache.set(parseKey, parsed);
    if (cache.size > PARSE_CACHE_LIMIT) {
      cache.delete(cache.keys().next().value as string);
    }

    const objectCache = parsedMessageObjectCacheRef.current;
    const hit = objectCache.get(msg);
    if (hit && hit.parsed === parsed) return hit.obj;

    const obj = { ...msg, parsed };
    objectCache.set(msg, { parsed, obj });
    return obj;
  }

  return parsedMessages;
};
