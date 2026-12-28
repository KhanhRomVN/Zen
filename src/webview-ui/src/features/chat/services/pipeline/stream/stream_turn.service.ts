/**
 * ------------------------------------------------------------------
 * Stream Turn Service
 * ------------------------------------------------------------------
 * Chạy stream cho một lượt chat và xử lý nội dung trả về.
 *
 * Main functions:
 * - applyMcpToolEvent
 * - buildMcpToolCallsContent
 * - transformStreamContent
 * - createStreamCallbacks
 * - runStreamTurn
 * ------------------------------------------------------------------
 */

import type { ToolFormat } from "@/shared/types/tool-format";
import { cleanClaudeSandboxTools } from "../../../processing/normalizers/claude-sandbox-tool.normalizer";
import { formatToolCalls, hasDeepseekDSML, processDeepseekContent } from "../../../processing/transformers/deepseek-dsml.transformer";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { DEFAULT_TOOL_FORMAT } from "@/shared/types/tool-format";
import type { Message } from "../../../types/chat/message.types";
import { StreamingService } from "./stream_transport.service";
import { markActionStatus } from "../../../utils/mark-action.util";

export const applyMcpToolEvent = (current: any[], toolEvent: any) => {
  const calls: any[] = [...current];
  const index = calls.findIndex((c) => c.call_id === toolEvent.call_id);
  const record = {
    ...calls[index],
    call_id: toolEvent.call_id,
    name: toolEvent.name,
    ...(toolEvent.phase === 'call'
      ? { arguments: toolEvent.arguments ?? {} }
      : { output: toolEvent.output ?? '', is_error: !!toolEvent.is_error }),
  };
  if (index === -1) calls.push(record);
  else calls[index] = record;
  return { calls, record, index: index === -1 ? calls.length - 1 : index };
};

export const buildMcpToolCallsContent = (calls: any[], toolFormat: ToolFormat): string =>
  formatToolCalls(
    calls.map((c) => ({ tool: c.name, params: c.arguments ?? {} })),
    toolFormat,
  );

interface TransformStreamContentParams {
  content: string;
  providerId?: string;
  toolFormat: ToolFormat;
  mcpToolCalls: any[];
}

export const transformStreamContent = ({
  content,
  providerId,
  toolFormat,
  mcpToolCalls,
}: TransformStreamContentParams): { content: string; dsmlConvertFailed?: boolean } => {
  const provider = (providerId ?? '').toLowerCase();
  let finalContent = content;
  let dsmlConvertFailed: boolean | undefined;

  // Path mapping luôn bật vì claude.ai web dùng sandbox path
  // /home/claude/work/... cần convert về workspace.
  if (provider === 'claude') {
    finalContent = cleanClaudeSandboxTools(content);
  } else if (provider === 'deepseek') {
    const dsmlDetected = hasDeepseekDSML(content);
    const processed = processDeepseekContent(content, toolFormat);
    if (processed.convertedToolCount > 0) {
      finalContent = processed.content;
    }
    dsmlConvertFailed = dsmlDetected && hasDeepseekDSML(processed.content);
  }

  if (mcpToolCalls.length > 0) {
    finalContent = `${buildMcpToolCallsContent(mcpToolCalls, toolFormat)}\n\n${finalContent}`;
  }

  return { content: finalContent, dsmlConvertFailed };
};

interface StreamCallbackDeps {
  assistantMessageId: string;
  finalModel: any;
  mcpResultsRef: { value: NonNullable<Message["mcpToolCalls"]> };
  claudeParsedContentRef: { value: string };
  qwenParentIdRef: MutableRefObject<any>;
  lastUsedModelRef: MutableRefObject<any>;
  lastUsedAccountRef: MutableRefObject<any>;
  conversationOverridesRef: MutableRefObject<any>;
  dsmlConvertFailedRef: MutableRefObject<boolean>;
  setMessages: Dispatch<SetStateAction<Message[]>>;
  setIsContinuingSync: (isContinuing: boolean) => void;
}

export const createStreamCallbacks = ({
  assistantMessageId,
  finalModel,
  mcpResultsRef,
  claudeParsedContentRef,
  qwenParentIdRef,
  lastUsedModelRef,
  lastUsedAccountRef,
  conversationOverridesRef,
  dsmlConvertFailedRef,
  setMessages,
  setIsContinuingSync,
}: StreamCallbackDeps): Parameters<typeof StreamingService.streamChat>[1] => ({
  onMetadata: (meta) => {
    // Update qwen parent ID
    if (meta.parent_id) {
      qwenParentIdRef.current = meta.parent_id;
    }

    const toolEvent = (meta as any).mcp_tool_event;
    if (toolEvent) {
      const {
        calls,
        record,
        index: actionIndex,
      } = applyMcpToolEvent(mcpResultsRef.value, toolEvent);
      mcpResultsRef.value = calls;

      if (toolEvent.phase === "result") {
        const actionId = `${assistantMessageId}-action-${actionIndex}`;
        window.postMessage(
          {
            command: "setToolOutput",
            actionId,
            output: record.output,
            isError: record.is_error,
          },
          "*",
        );
        markActionStatus(actionId, record.is_error);
      }

      const liveContent = buildMcpToolCallsContent(
        calls,
        conversationOverridesRef.current?.toolFormat ??
          DEFAULT_TOOL_FORMAT,
      );
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMessageId
            ? {
                ...m,
                providerId: finalModel?.providerId,
                content: liveContent,
                mcpToolCalls: calls,
              }
            : m,
        ),
      );
    }

    if (Array.isArray((meta as any).mcp_tool_calls)) {
      mcpResultsRef.value = (meta as any).mcp_tool_calls;
    }

    // Update last used model/account
    if (meta.providerId || meta.modelId) {
      const serverModelId =
        meta.modelId || lastUsedModelRef.current?.id;
      const serverProviderId =
        meta.providerId || lastUsedModelRef.current?.providerId;
      const sentModelId = finalModel?.id;
      const sentProviderId = finalModel?.providerId;

      if (
        !lastUsedModelRef.current ||
        (serverModelId === sentModelId &&
          serverProviderId === sentProviderId)
      ) {
        lastUsedModelRef.current = {
          id: serverModelId,
          providerId: serverProviderId,
        };
      }
    }

    if (meta.accountId) {
      lastUsedAccountRef.current = { id: meta.accountId };
    }
  },
  onContinuing: (isContinuing) => {
    setIsContinuingSync(isContinuing);
  },

  onFirstContent: () => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === assistantMessageId
          ? { ...m, hasReceivedContent: true }
          : m,
      ),
    );
  },

  onContent: (content) => {
    const transformed = transformStreamContent({
      content,
      providerId: finalModel?.providerId,
      toolFormat:
        conversationOverridesRef.current?.toolFormat ??
        DEFAULT_TOOL_FORMAT,
      mcpToolCalls: mcpResultsRef.value,
    });
    const finalContent = transformed.content;
    if (transformed.dsmlConvertFailed !== undefined) {
      dsmlConvertFailedRef.current = transformed.dsmlConvertFailed;
    }

    // Lưu vào ref để apply vào assistantMessage sau khi streamChat return
    claudeParsedContentRef.value = finalContent;

    // Update UI with parsed content (called ONCE at the end with full content)
    setMessages((prev) => {
      const targetIndex = prev.findIndex(
        (m) => m.id === assistantMessageId,
      );
      if (targetIndex === -1) return prev;

      const currentMessage = prev[targetIndex];

      // Replace content and clear thinking
      const updatedMessage = {
        ...currentMessage,
        content: finalContent, // Replace with full parsed content
        thinking: undefined, // Clear thinking field after parsing
      };
      const newArray = prev.slice();
      newArray[targetIndex] = updatedMessage;
      return newArray;
    });
  },
});

type StreamArgs = Parameters<typeof StreamingService.streamChat>[0];
type CallbackArgs = Parameters<typeof createStreamCallbacks>[0];

interface StreamTurnParams extends Omit<
  CallbackArgs,
  "assistantMessageId" | "mcpResultsRef" | "claudeParsedContentRef"
> {
  userMessage: Message;
  skipFirstRequestLogic?: boolean;
  extraOptions?: { user_action?: string; edit_message_id?: string };
  effectiveParentMessageId: StreamArgs["parentMessageId"];
  apiUrl: StreamArgs["apiUrl"];
  finalAccount: StreamArgs["account"];
  payloadMessages: StreamArgs["messages"];
  convIdToSend: StreamArgs["conversationId"];
  refFileIds: StreamArgs["refFileIds"];
  abortController: AbortController;
}

export const runStreamTurn = async ({
  userMessage,
  skipFirstRequestLogic,
  extraOptions,
  effectiveParentMessageId,
  apiUrl,
  finalModel,
  finalAccount,
  payloadMessages,
  convIdToSend,
  refFileIds: ref_file_ids,
  abortController,
  qwenParentIdRef,
  lastUsedModelRef,
  lastUsedAccountRef,
  conversationOverridesRef,
  dsmlConvertFailedRef,
  setMessages,
  setIsContinuingSync,
}: StreamTurnParams) => {
  // For Qwen regenerate support: save the fid and parentId used for this message
  // so that handleRegenerateRequest can pass them back as edit_message_id / parent_message_id.
  const isQwenProvider =
    (finalModel?.providerId ?? "").toLowerCase() === "qwen";
  // Pre-generate fid for Qwen messages (both normal chat and edit).
  // This fid is passed to the provider so the server stores the exact same UUID,
  // allowing us to reference it later for regenerate/edit.
  const qwenMessageFid =
    isQwenProvider && !skipFirstRequestLogic ? crypto.randomUUID() : undefined;

  if (qwenMessageFid) {
    userMessage.providerFid = qwenMessageFid;
    userMessage.providerParentId = effectiveParentMessageId ?? undefined;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === userMessage.id
          ? {
              ...m,
              providerFid: qwenMessageFid,
              providerParentId: effectiveParentMessageId ?? undefined,
            }
          : m,
      ),
    );
  }

  // Create placeholder assistant message
  const assistantMessageId = `msg-${Date.now()}-assistant`;
  const placeholderAssistant: Message = {
    id: assistantMessageId,
    role: "assistant",
    content: "",
    timestamp: Date.now(),
  };

  // Add placeholder to messages
  setMessages((prev) => [...prev, placeholderAssistant]);

  // Ref để bridge finalContent từ onContent callback sang sau khi streamChat return
  // (assistantMessage chưa tồn tại khi callback được định nghĩa)
  const claudeParsedContentRef = { value: "" };
  const mcpResultsRef: { value: NonNullable<Message["mcpToolCalls"]> } = {
    value: [],
  };
  const streamResult = await StreamingService.streamChat(
    {
      thinkingEnabled: localStorage.getItem("zen-thinking-enabled") === "true",
      searchEnabled: localStorage.getItem("zen-search-enabled") === "true",
      apiUrl,
      model: finalModel,
      account: finalAccount,
      messages: payloadMessages,
      conversationId: convIdToSend,
      parentMessageId: effectiveParentMessageId,
      refFileIds: ref_file_ids,
      abortController: abortController,
      // Pass the pre-generated fid so the provider stores the exact UUID we saved.
      // For edit flow: editMessageId is the fid to overwrite (same value as messageFid).
      // For chat flow: messageFid ensures the stored fid matches what Qwen server uses.
      ...(qwenMessageFid ? { messageFid: qwenMessageFid } : {}),
      ...(extraOptions?.user_action
        ? { userAction: extraOptions.user_action }
        : {}),
      ...(extraOptions?.edit_message_id
        ? { editMessageId: extraOptions.edit_message_id }
        : {}),
    },
    createStreamCallbacks({
      assistantMessageId,
      finalModel,
      mcpResultsRef,
      claudeParsedContentRef,
      qwenParentIdRef,
      lastUsedModelRef,
      lastUsedAccountRef,
      conversationOverridesRef,
      dsmlConvertFailedRef,
      setMessages,
      setIsContinuingSync,
    }),
  );

  return {
    streamResult,
    assistantMessageId,
    mcpResultsRef,
    claudeParsedContentRef,
  };
};
