/**
 * ------------------------------------------------------------------
 * Conversation Restore Service
 * ------------------------------------------------------------------
 * Helper thuần (không React) cho restore/revert conversation.
 *
 * Main features:
 * - mapRestoredMessages     : Gán id cho message restore từ host
 * - deriveRestoredSession   : Suy ra backend id, meta, model/account từ lịch sử
 * - computeRevert           : Tính kết quả revert về một user message
 * - getFirstUserContent     : Nội dung user message đầu tiên (revert __first__)
 * - readRevertParent / writeRevertParent : Lưu parent message id của revert
 * - buildCommitErrorMessage : Message lỗi commit/push
 * ------------------------------------------------------------------
 */

import type { Message } from '../types/chat/message.types';
import { USER_MESSAGE_TAG_REGEX } from '../utils/user-message.util';

export const extractUserMessageText = (content: string): string => {
  const match = content.match(USER_MESSAGE_TAG_REGEX);
  return match ? match[1] : content;
};

export const mapRestoredMessages = (messages: Message[]): Message[] =>
  messages.map((msg, i) => ({
    ...msg,
    id: msg.id || `restored-${Date.now()}-${i}`,
  }));

interface RestoredData {
  conversationId: string;
  backendConversationId?: string;
}

export const deriveRestoredSession = (restored: Message[], data: RestoredData) => {
  const reversed = [...restored].reverse();
  const backendIdFromMsg = reversed.find((m) => m.conversationId)?.conversationId;
  const lastAssistantWithMeta = reversed.find(
    (m) => m.role === 'assistant' && m.providerId && m.modelId,
  );

  const backendId = backendIdFromMsg || data.backendConversationId || data.conversationId;
  const restoredMeta = lastAssistantWithMeta
    ? {
        providerId: lastAssistantWithMeta.providerId,
        modelId: lastAssistantWithMeta.modelId,
        accountId: lastAssistantWithMeta.accountId,
      }
    : undefined;
  const model: any = lastAssistantWithMeta
    ? {
        providerId: lastAssistantWithMeta.providerId!,
        id: lastAssistantWithMeta.modelId!,
        name: lastAssistantWithMeta.modelId!,
      }
    : undefined;
  const account: any = lastAssistantWithMeta?.accountId
    ? {
        id: lastAssistantWithMeta.accountId!,
        email: lastAssistantWithMeta.email!,
        provider_id: lastAssistantWithMeta.providerId!,
      }
    : undefined;

  return { backendId, restoredMeta, model, account };
};

export const getFirstUserContent = (messages: Message[]): string => {
  const firstUserMsg = messages.find((m) => !m.uiHidden && !m.isCancelled && m.role === 'user');
  return extractUserMessageText(firstUserMsg?.content || '');
};

export const computeRevert = (messages: Message[], targetId: string | null) => {
  const idx = targetId ? messages.findIndex((m) => m.id === targetId) : -1;
  if (idx === -1) return null;

  const prevAssistant = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'assistant');
  return {
    content: extractUserMessageText(messages[idx].content),
    reverted: messages.slice(0, idx),
    parentMessageId: prevAssistant?.response_message_id || null,
  };
};

const revertParentKey = (conversationId: string | undefined) =>
  `zen-revert-parent:${conversationId}`;

export const readRevertParent = (conversationId: string | undefined): string | null =>
  sessionStorage.getItem(revertParentKey(conversationId));

export const writeRevertParent = (conversationId: string, parentMessageId: string | null) => {
  if (parentMessageId) {
    sessionStorage.setItem(revertParentKey(conversationId), parentMessageId);
  } else {
    sessionStorage.removeItem(revertParentKey(conversationId));
  }
};

export const buildCommitErrorMessage = (errorMsg: string): Message => ({
  id: `msg-error-${Date.now()}`,
  role: 'assistant',
  content: `❌ **Lỗi commit/push**\n\n\`\`\`\n${errorMsg}\n\`\`\``,
  timestamp: Date.now(),
  isError: true,
});