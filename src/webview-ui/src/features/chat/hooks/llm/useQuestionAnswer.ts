/**
 * ------------------------------------------------------------------
 * useQuestionAnswer
 * ------------------------------------------------------------------
 * Xử lý khi người dùng trả lời block question.
 *
 * Main functions:
 * - useQuestionAnswer() : Lưu lựa chọn và gửi câu trả lời cho LLM
 * ------------------------------------------------------------------
 */

import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { Question, QuestionAnswer } from "../../types/chat/message.types";
import { saveConversation } from "../../services/conversation_storage.service";
import { formatQuestionAnswerPrompt } from "../../blocks/question/question-answer-formatter";

interface UseQuestionAnswerParams {
  selectedTab: any;
  sendMessage: (...args: any[]) => unknown;
  promptLengthMode: unknown;
  setMessages: Dispatch<SetStateAction<any[]>>;
  setCurrentConversationId: (id: string) => void;
  messagesRef: MutableRefObject<any[]>;
  isProcessingRef: MutableRefObject<boolean>;
  currentConversationIdRef: MutableRefObject<any>;
  backendConversationIdRef: MutableRefObject<any>;
  conversationOverridesRef: MutableRefObject<any>;
}

export const useQuestionAnswer = ({
  selectedTab,
  sendMessage,
  promptLengthMode,
  setMessages,
  setCurrentConversationId,
  messagesRef,
  isProcessingRef,
  currentConversationIdRef,
  backendConversationIdRef,
  conversationOverridesRef,
}: UseQuestionAnswerParams) => {
  const answerTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(answerTimerRef.current), []);

  /**
   * Handle select option
   */
  const handleSelectOption = useCallback(
    (messageId: string, option: string) => {
      // Guard: Don't process if already sending a message
      if (isProcessingRef.current) {
        console.warn(
          `[Zen][handleSelectOption] BLOCKED - already processing, skipping option selection`,
        );
        return;
      }

      // P0-04A FIX: Extract side effects from updater
      let parsedPayload: {
        allAnswered?: boolean;
        answers?: Record<string, QuestionAnswer>;
        questions?: Question[];
      } | null = null;

      try {
        const parsed = JSON.parse(option);
        if (parsed.allAnswered === true && parsed.answers) {
          parsedPayload = parsed;
        }
      } catch (e) {}

      let convId = currentConversationIdRef.current;
      if (!convId) {
        convId = crypto.randomUUID?.() || Date.now().toString();
        currentConversationIdRef.current = convId;
        setCurrentConversationId(convId);
      }

      // Pure updater: only compute new state
      const updatedMessages = messagesRef.current.map((m) =>
        m.id === messageId ? { ...m, selectedOption: option } : m,
      );
      messagesRef.current = updatedMessages;
      setMessages(updatedMessages);

      // Side effects run after setState
      const sessionId = selectedTab?.sessionId || -1;
      const folderPath = selectedTab?.folderPath || null;
      const effectiveOverridesForSelect =
        promptLengthMode === "none"
          ? {
              useSkillEnabled: false,
            }
          : conversationOverridesRef.current;

      saveConversation(
        sessionId,
        folderPath,
        updatedMessages,
        convId,
        selectedTab || undefined,
        true,
        undefined,
        backendConversationIdRef.current,
        undefined,
        undefined,
        false,
        effectiveOverridesForSelect,
      );

      if (parsedPayload && parsedPayload.answers) {
        const payload = parsedPayload;
        // ASSUMED: đang processing (vd queued receive_message chạy trước) thì chờ rảnh rồi mới gửi answer, tối đa ~2 phút; trước đây bị hủy nên answer mất
        const targetConvId = convId;
        const sendAnswer = (attempt: number) => {
          if (currentConversationIdRef.current !== targetConvId) return;
          if (isProcessingRef.current) {
            if (attempt >= 600) {
              console.warn(
                `[Zen][handleSelectOption] Still processing after 2 minutes, dropping question answer`,
                { messageId },
              );
              return;
            }
            answerTimerRef.current = setTimeout(() => sendAnswer(attempt + 1), 200);
            return;
          }

          const promptText = formatQuestionAnswerPrompt(
            payload.questions || [],
            payload.answers || {},
          );
          sendMessage(
            promptText,
            undefined,
            undefined,
            undefined,
            true,
            undefined,
            true,
          );
        };
        answerTimerRef.current = setTimeout(() => sendAnswer(0), 100);
      }
    },
    [selectedTab, sendMessage, promptLengthMode],
  );

  return handleSelectOption;
};
