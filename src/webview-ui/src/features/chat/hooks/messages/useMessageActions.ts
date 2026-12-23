import { useCallback } from "react";
import { Message } from "../../types/chat/message.types";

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

export function useMessageActions({
  messages,
  onSendMessage,
  onRevertConversation,
}: UseMessageActionsProps) {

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

      // Extract original content from formatted rawRequest
      const userContentMatch = userMsg.rawRequest.match(
        /<user-message>\n?([\s\S]*?)\n?<\/user-message>/,
      );
      let contentToSend: string;
      let shouldSkipLogic: boolean;

      if (userContentMatch) {
        contentToSend = userContentMatch[1];
        shouldSkipLogic = false;
      } else {
        contentToSend = userMsg.rawRequest;
        shouldSkipLogic = true;
      }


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

      // P0-11: Fallback for providers without edit support: revert then resend
      // Host revert is fire-and-forget (no ack event). Use 500ms delay as best-effort sequencing.
      // TODO: Request host to add 'conversationReverted' event with conversationId so we can wait for it.
      if (onRevertConversation) {
        onRevertConversation(messageId, userMsg.timestamp);
      }
      setTimeout(() => {
        onSendMessage(
          contentToSend,
          filesOf(userMsg),
          undefined,
          undefined,
          shouldSkipLogic,
        );
      }, 500);
    },
    [messages, onRevertConversation, onSendMessage],
  );

  /**
   * Edit a user message with new content (and optionally revert file changes).
   */
  const handleEditRequest = useCallback(
    (messageId: string, newContent: string, revert: boolean) => {
      const msgIndex = messages.findIndex((m) => m.id === messageId);
      if (msgIndex === -1) return;

      const userMsg = messages[msgIndex];
      if (userMsg.role !== "user") return;
      if (!onSendMessage) return;

      let rawTemplate = userMsg.rawRequest || "";

      // Determine skipLogic: if rawRequest has user-message wrapper, use full pipeline
      const hasWrapper = /<user-message>/.test(rawTemplate);
      const shouldSkipLogic = !hasWrapper;

      // P0-11: If revert requested, do it first, then send after delay
      if (revert && onRevertConversation) {
        onRevertConversation(messageId, userMsg.timestamp);
        // P0-11: Host revert is fire-and-forget. Use 500ms delay.
        setTimeout(() => {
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
        }, 500);
        return;
      }
      // P0-11: No revert: use Qwen edit flow if available, otherwise just send
      if (userMsg.providerFid) {
        // Dù Qwen tự xóa phía server, UI local vẫn cần revert để tránh duplicate message
        if (onRevertConversation) {
          onRevertConversation(messageId, userMsg.timestamp);
        }
        // P0-11: Host revert is fire-and-forget. Use 500ms delay.
        setTimeout(() => {
          onSendMessage(
            newContent,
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
        }, 500);
        return;
      }

      // P0-11: Fallback: revert anyway (no edit support without providerFid)
      if (onRevertConversation) {
        onRevertConversation(messageId, userMsg.timestamp);
      }
      // P0-11: Host revert is fire-and-forget. Use 500ms delay.
      setTimeout(() => {
        onSendMessage(
          newContent,
          filesOf(userMsg),
          undefined,
          undefined,
          shouldSkipLogic,
        );
      }, 500);
    },
    [messages, onRevertConversation, onSendMessage],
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

      // First revert to this message (removes all messages after)
      if (onRevertConversation) {
        onRevertConversation(messageId, targetMessage.timestamp);
      }

      if (onSendMessage && prevUserMsg.rawRequest) {
        // P0-11: Host revert is fire-and-forget (no ack event). Use 500ms delay.
        setTimeout(() => {
          let rawReq = prevUserMsg!.rawRequest || "";


          // Extract original content from formatted rawRequest
          const userContentMatch = rawReq.match(
            /<user-message>\n?([\s\S]*?)\n?<\/user-message>/,
          );
          let contentToSend: string;
          let shouldSkipLogic: boolean;

          if (userContentMatch) {
            contentToSend = userContentMatch[1];
            shouldSkipLogic = false;
          } else {
            contentToSend = rawReq;
            shouldSkipLogic = true;
          }

          onSendMessage(
            contentToSend,
            filesOf(prevUserMsg!),
            undefined,
            undefined,
            shouldSkipLogic,
          );
        }, 500);
      }
    },
    [messages, onRevertConversation, onSendMessage],
  );

  return { handleRegenerateRequest, handleEditRequest, handleRetryRequest };
}
