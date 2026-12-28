/**
 * ------------------------------------------------------------------
 * Turn Result Service
 * ------------------------------------------------------------------
 * Gộp kết quả stream, parse phản hồi và quyết định bước tiếp theo.
 *
 * Main functions:
 * - applyTurnMetadata
 * - mergeParsedResult
 * - applyStreamResult
 * - saveAndParseTurn
 * - decidePostResponse
 * ------------------------------------------------------------------
 */

import type React from "react";
import type { Message } from "../../../types/chat/message.types";
import { DEFAULT_TOOL_FORMAT } from "@/shared/types/tool-format";
import type { ToolFormat } from "@/shared/types/tool-format";
import { extractConversationTitle } from "../../../blocks/conversation-title/conversation-title.parser";
import { parseAIResponse } from "../../../processing/parsers/response/response.parser";
import type { ToolAction } from "../../../types/chat/response.types";
import { persistTurn } from "./turn_persist.service";
import { MAX_NO_TAG_RETRY } from "../../../constants/chat-retry.constants";


// Cả hai hàm đầu vào đều mutate tại chỗ, giống code gốc: caller lưu chính các object này.
export const applyTurnMetadata = (
  userMessage: Message | undefined,
  assistantMessage: Message,
  model?: { providerId?: string; id?: string },
  account?: { id?: string },
): void => {
  if (!userMessage) return;
  userMessage.providerId = assistantMessage.providerId || model?.providerId;
  userMessage.modelId = assistantMessage.modelId || model?.id;
  userMessage.accountId = assistantMessage.accountId || account?.id;
  if (assistantMessage.websiteUrl) userMessage.websiteUrl = assistantMessage.websiteUrl;
  if (assistantMessage.email) userMessage.email = assistantMessage.email;

  assistantMessage.providerId = userMessage.providerId;
  assistantMessage.modelId = userMessage.modelId;
  assistantMessage.accountId = userMessage.accountId;
  if (userMessage.websiteUrl) assistantMessage.websiteUrl = userMessage.websiteUrl;
  if (userMessage.email) assistantMessage.email = userMessage.email;
};

export const mergeParsedResult = (
  messages: Message[],
  assistantMessageId: string,
  assistantMessage: Message,
  hasParsingError: boolean,
): Message[] =>
  messages.map((m) => {
    if (m.id !== assistantMessageId) return m;
    const { parseDebugInfo } = assistantMessage;
    return hasParsingError
      ? { ...m, content: assistantMessage.content, isError: true, parseDebugInfo }
      : { ...m, parsed: assistantMessage.parsed, parseDebugInfo };
  });

interface ApplyStreamResultParams {
  assistantMessage: Message;
  assistantMessageId: string;
  mcpToolCalls: NonNullable<Message["mcpToolCalls"]>;
  parsedContent: string;
  backendConversationId: string | null | undefined;
  chatUuid: string;
  backendConversationIdRef: { current: string };
}

export const applyStreamResult = ({
  assistantMessage,
  assistantMessageId,
  mcpToolCalls,
  parsedContent,
  backendConversationId,
  chatUuid,
  backendConversationIdRef,
}: ApplyStreamResultParams) => {
  // Merge the final message from StreamingService with our tracked message
  assistantMessage.id = assistantMessageId;
  if (mcpToolCalls.length > 0) assistantMessage.mcpToolCalls = mcpToolCalls;

  // Apply parsed content (claude provider: strip markers + convert tools)
  if (parsedContent) {
    assistantMessage.content = parsedContent;
    // rawResponse được dùng bởi parseAIResponse — cần sync lại
    assistantMessage.rawResponse = assistantMessage.thinking
      ? `${assistantMessage.thinking}\n\n${parsedContent}`
      : parsedContent;
  }

  // Store backend conversation ID
  if (backendConversationId) {
    backendConversationIdRef.current = backendConversationId;
    try {
      sessionStorage.setItem(
        `zen-backend-conv:${chatUuid}`,
        backendConversationId,
      );
    } catch {}
  }
};

interface SaveAndParseParams {
  turn: Parameters<typeof persistTurn>[0];
  assistantMessage: Message;
  toolFormat: ToolFormat | undefined;
  backendConversationId: string | null | undefined;
  backendConversationIdRef: { readonly current: string };
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  onConversationTitleChange?: (title: string) => void;
}

export const saveAndParseTurn = ({
  turn,
  assistantMessage,
  toolFormat,
  backendConversationId,
  backendConversationIdRef,
  setMessages,
  onConversationTitleChange,
}: SaveAndParseParams) => {
  const firstSave = persistTurn(turn);

  let parsed: any = null;
  let hasParsingError = false;
  // rawResponse gồm cả thinking nên được ưu tiên hơn content
  const rawContent = assistantMessage.rawResponse || assistantMessage.content;

  try {
    parsed = parseAIResponse(rawContent, toolFormat ?? DEFAULT_TOOL_FORMAT);
    assistantMessage.parsed = parsed;
    const actions = parsed.actions.map((action: ToolAction, index: number) => ({
      index,
      type: action.type,
      params: action.params,
      status: action.isError || action.errorMessage ? "error" : "success",
      errorMessage: action.errorMessage,
      errorCode: action.errorCode,
      extractedParams: Object.entries(action.params).map(([name, value]) => ({
        name,
        found: value !== undefined && value !== null && value !== "",
        length: typeof value === "string" ? value.length : undefined,
      })),
    }));
    assistantMessage.parseDebugInfo = {
      totalActions: parsed.actions.length,
      successfulActions: actions.filter((a: any) => a.status === "success").length,
      failedActions: actions.filter((a: any) => a.status === "error").length,
      actions,
      contentBlocks: parsed.contentBlocks.map((block: any, index: number) => ({
        index,
        type: block.type,
        contentLength: block.content?.length || 0,
        language: block.language,
        actionIndex: block.actionIndex,
      })),
      contentBlockStats: parsed.contentBlocks.reduce((acc: any, block: any) => {
        acc[block.type] = (acc[block.type] || 0) + 1;
        return acc;
      }, {}),
    };
  } catch (parseError) {
    const errorDetails =
      parseError instanceof Error ? parseError.message : "Unknown parsing error";

    hasParsingError = true;
    assistantMessage.content = `Error: Failed to parse response\n\nDetails: ${errorDetails}\n\n**Note:** The response was received but could not be displayed due to malformed content. This usually happens when tool calls are missing closing tags.\n\nYou can try:\n- Regenerating the response\n- Asking the assistant to fix the issue`;
    assistantMessage.isError = true;
    assistantMessage.parseDebugInfo = {
      totalActions: 0,
      successfulActions: 0,
      failedActions: 0,
      actions: [],
      parseError: {
        message: errorDetails,
        rawContent: rawContent?.substring(0, 500) || "(empty)",
      },
    };
  }

  setMessages((prev) =>
    mergeParsedResult(
      prev,
      assistantMessage.id,
      assistantMessage,
      hasParsingError,
    ),
  );

  const conversationTitle = extractConversationTitle(parsed);

  if (conversationTitle && onConversationTitleChange) {
    onConversationTitleChange(conversationTitle);
  }

  // nối sau firstSave để hai lần read-modify-write không chồng nhau
  void firstSave.then(() =>
    persistTurn({
      ...turn,
      backendConversationId:
        backendConversationId || backendConversationIdRef.current,
      title: conversationTitle,
    }),
  );

  return { parsed, hasParsingError };
};

interface DecidePostResponseParams {
  parsed: any;
  hasParsingError: boolean;
  dsmlConvertFailed: boolean;
  noTagRetryCount: number;
  hasToolHandler: boolean;
}

type PostResponseDecision =
  | { type: 'complete'; noTagRetryCount: number; consumedDsmlFlag: boolean }
  | { type: 'retry'; noTagRetryCount: number; consumedDsmlFlag: boolean }
  | {
      type: 'tools';
      actions: (ToolAction & { _index: number })[];
      noTagRetryCount: number;
      consumedDsmlFlag: boolean;
    };

export const decidePostResponse = ({
  parsed,
  hasParsingError,
  dsmlConvertFailed,
  noTagRetryCount,
  hasToolHandler,
}: DecidePostResponseParams): PostResponseDecision => {
  if (!hasParsingError && parsed && parsed.onlyThinkingDetected) {
    console.warn(
      '[Zen][sendMessage] ⚠️ Only-thinking response detected - completing without retry',
    );
    return { type: 'complete', noTagRetryCount, consumedDsmlFlag: false };
  }

  let nextRetryCount = noTagRetryCount;
  let consumedDsmlFlag = false;

  if (!hasParsingError && parsed) {
    consumedDsmlFlag = true;
    if (!dsmlConvertFailed) {
      nextRetryCount = 0;
    } else if (noTagRetryCount < MAX_NO_TAG_RETRY) {
      nextRetryCount = noTagRetryCount + 1;
      return { type: 'retry', noTagRetryCount: nextRetryCount, consumedDsmlFlag };
    } else {
      console.warn('[Chat] no-tag retry limit reached, keeping response as-is', {
        maxRetry: MAX_NO_TAG_RETRY,
      });
      nextRetryCount = 0;
    }
  }

  if (!hasParsingError && parsed && hasToolHandler && parsed.actions?.length > 0) {
    const actions = parsed.actions.map((action: ToolAction, index: number) => ({ ...action, _index: index }));
    if (actions.length > 0) {
      return { type: 'tools', actions, noTagRetryCount: nextRetryCount, consumedDsmlFlag };
    }
  }

  return { type: 'complete', noTagRetryCount: nextRetryCount, consumedDsmlFlag };
};
