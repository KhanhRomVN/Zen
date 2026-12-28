/**
 * ------------------------------------------------------------------
 * Turn Persist Service
 * ------------------------------------------------------------------
 * Lưu hội thoại sau một lượt và dựng message khi lượt đó lỗi.
 *
 * Main functions:
 * - persistTurn()        : Gọi saveConversation bằng object param
 * - buildErrorMessage()  : Tạo message lỗi của assistant
 * - dropEmptyAssistant() : Bỏ placeholder rỗng khi người dùng huỷ
 * - saveActionConversation() : Adapter lưu cho useMessageActionEvents
 * - handleTurnError()    : Xử lý lượt bị huỷ hoặc lỗi
 * ------------------------------------------------------------------
 */

import type React from "react";
import { saveConversation } from "../../../services/conversation_storage.service";
import type { Message } from "../../../types/chat/message.types";

type SaveArgs = Parameters<typeof saveConversation>;

interface PersistTurnParams {
  sessionId: SaveArgs[0];
  folderPath: SaveArgs[1];
  messages: SaveArgs[2];
  conversationId: SaveArgs[3];
  tab: SaveArgs[4] | null;
  title?: SaveArgs[6];
  backendConversationId: SaveArgs[7];
  overrides: SaveArgs[11];
}

export const persistTurn = ({
  sessionId,
  folderPath,
  messages,
  conversationId,
  tab,
  title,
  backendConversationId,
  overrides,
}: PersistTurnParams) =>
  saveConversation(
    sessionId,
    folderPath,
    messages,
    conversationId,
    tab || undefined,
    false,
    title,
    backendConversationId,
    undefined,
    undefined,
    false, // skipSave
    overrides,
  );

export const buildErrorMessage = (error: unknown): Message => ({
  id: `msg-${Date.now()}-error`,
  role: "assistant",
  content: `Error: ${error instanceof Error ? error.message : JSON.stringify(error)}`,
  timestamp: Date.now(),
  isError: true,
});

export const dropEmptyAssistant = (messages: Message[]): Message[] =>
  messages.filter(
    (m) => !(m.role === "assistant" && !m.content && !m.mcpToolCalls?.length),
  );

export const saveActionConversation = async (
  sessionId: SaveArgs[0],
  folderPath: SaveArgs[1],
  messages: SaveArgs[2],
  conversationId: SaveArgs[3],
  session: SaveArgs[4],
  skipTimestamp: SaveArgs[5],
  _uiHidden?: unknown,
  backendConversationId?: SaveArgs[7],
): Promise<void> => {
  await saveConversation(
    sessionId,
    folderPath,
    messages,
    conversationId,
    session,
    skipTimestamp,
    undefined,
    backendConversationId,
  );
};

interface TurnErrorParams {
  sessionId: SaveArgs[0];
  folderPath: SaveArgs[1];
  chatUuid: string;
  tab: PersistTurnParams["tab"];
  messagesRef: { current: Message[] };
  backendConversationIdRef: { readonly current: string };
  conversationOverridesRef: { readonly current: SaveArgs[11] };
  onRequestErrorRef: { readonly current?: (message: string) => void };
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  setIsProcessingSync: (value: boolean) => void;
}

export const handleTurnError = (
  error: unknown,
  {
    sessionId,
    folderPath,
    chatUuid,
    tab,
    messagesRef,
    backendConversationIdRef,
    conversationOverridesRef,
    onRequestErrorRef,
    setMessages,
    setIsProcessingSync,
  }: TurnErrorParams,
) => {
  if (error instanceof Error && error.name === "AbortError") {
    setMessages(dropEmptyAssistant);
    setIsProcessingSync(false);
    return;
  }

  const errorMessage = buildErrorMessage(error);

  onRequestErrorRef.current?.(errorMessage.content);

  const messagesWithError = [
    ...messagesRef.current.filter((m) => !m.isCancelled),
    errorMessage,
  ];
  setMessages(messagesWithError);
  messagesRef.current = messagesWithError;

  if (chatUuid) {
    persistTurn({
      sessionId,
      folderPath,
      messages: messagesWithError,
      conversationId: chatUuid,
      tab,
      backendConversationId: backendConversationIdRef.current || undefined,
      overrides: conversationOverridesRef.current,
    });
  }
  setIsProcessingSync(false);
};
