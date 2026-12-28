import { useCallback } from "react";
import { Message } from "../../types/chat/message.types";
import { USER_MESSAGE_TAG_REGEX } from "../../utils/user-message.util";

interface UseMessageActionsProps {
  messages: Message[];
  onSendMessage?: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
    extraOptions?: {
      user_action?: string;
      edit_message_id?: string;
      parent_message_id?: string;
    },
  ) => void | Promise<void>;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
}

// Gửi lại phải kèm cả snippet và file ngoài, không chỉ uploadedFiles
const filesOf = (message: Message): any[] => {
  const uploaded: any[] = message.uploadedFiles ?? [];
  const ids = new Set(uploaded.map((f) => f.id));
  const attached: any[] = (message as any).attachedItems ?? [];
  return [...uploaded, ...attached.filter((f) => !ids.has(f.id))];
};

const parseRawRequest = (rawRequest: string) => {
  const match = rawRequest.match(USER_MESSAGE_TAG_REGEX);
  return {
    contentToSend: match ? match[1] : rawRequest,
    shouldSkipLogic: !match,
  };
};

export function useMessageActions({
  messages,
  onSendMessage,
  onRevertConversation,
}: UseMessageActionsProps) {
  // Host revert không có event ack nên chờ 500ms trước khi gửi lại.
  // TODO: host thêm event 'conversationReverted' để chờ đúng thời điểm.
  const revertThenSend = useCallback(
    (messageId: string, timestamp: number, send: () => void) => {
      onRevertConversation?.(messageId, timestamp);
      setTimeout(send, 500);
    },
    [onRevertConversation],
  );

  /**
   * Regenerate a user message: revert to this message (removes it + everything
   * after) then resend its own rawRequest content unchanged.
   */
  const handleRegenerateRequest = useCallback(
    (messageId: string) => {
      const msgIndex = messages.findIndex((m) => m.id === messageId);
      if (msgIndex === -1) return;

      const userMsg = messages[msgIndex];
      if (userMsg.role !== "user") return;
      if (!onSendMessage || !userMsg.rawRequest) return;

      const { contentToSend, shouldSkipLogic } = parseRawRequest(userMsg.rawRequest);


      // If we have Qwen provider fid + parentId, use edit flow (no revert needed —
      // Qwen will overwrite the message and delete children on the server side).
      if (userMsg.providerFid) {
        onSendMessage(
          contentToSend,
          filesOf(userMsg),
          undefined,
          undefined,
          shouldSkipLogic,
          undefined,
          undefined,
          {
            user_action: "edit",
            edit_message_id: userMsg.providerFid,
            parent_message_id: userMsg.providerParentId,
          },
        );
        return;
      }

      // Provider không hỗ trợ edit: revert rồi gửi lại
      revertThenSend(messageId, userMsg.timestamp, () => {
        onSendMessage(
          contentToSend,
          filesOf(userMsg),
          undefined,
          undefined,
          shouldSkipLogic,
        );
      });
    },
    [messages, revertThenSend, onSendMessage],
  );

  /**
   * Edit a user message with new content (and optionally revert file changes).
   */
  const handleEditRequest = useCallback(
    (messageId: string, newContent: string, _revert: boolean) => {
      const msgIndex = messages.findIndex((m) => m.id === messageId);
      if (msgIndex === -1) return;

      const userMsg = messages[msgIndex];
      if (userMsg.role !== "user") return;
      if (!onSendMessage) return;

      const { shouldSkipLogic } = parseRawRequest(userMsg.rawRequest || "");

      // Luôn revert local, kể cả khi provider tự xoá phía server, để tránh trùng message
      revertThenSend(messageId, userMsg.timestamp, () => {
        onSendMessage(
          newContent,
          filesOf(userMsg),
          undefined,
          undefined,
          shouldSkipLogic,
          undefined,
          undefined,
          userMsg.providerFid
            ? {
                user_action: "edit",
                edit_message_id: userMsg.providerFid,
                parent_message_id: userMsg.providerParentId,
              }
            : undefined,
        );
      });
    },
    [messages, revertThenSend, onSendMessage],
  );

  /**
   * Retry an assistant message: find the preceding user message, revert to
   * the assistant message, then resend the user message.
   */
  const handleRetryRequest = useCallback(
    (messageId: string) => {
      const msgIndex = messages.findIndex((m) => m.id === messageId);
      if (msgIndex <= 0) return;

      let prevUserMsg: Message | null = null;
      for (let i = msgIndex - 1; i >= 0; i--) {
        if (messages[i].role === "user") {
          prevUserMsg = messages[i];
          break;
        }
      }
      if (!prevUserMsg) return;

      const targetMessage = messages[msgIndex];

      revertThenSend(messageId, targetMessage.timestamp, () => {
        if (!onSendMessage || !prevUserMsg!.rawRequest) return;
        const { contentToSend, shouldSkipLogic } = parseRawRequest(prevUserMsg!.rawRequest);
        onSendMessage(
          contentToSend,
          filesOf(prevUserMsg!),
          undefined,
          undefined,
          shouldSkipLogic,
        );
      });
    },
    [messages, revertThenSend, onSendMessage],
  );

  return { handleRegenerateRequest, handleEditRequest, handleRetryRequest };
}
