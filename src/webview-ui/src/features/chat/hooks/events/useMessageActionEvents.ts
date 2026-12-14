import { useEffect } from "react";
import { Message } from "../../types/message.types";
import { ChatSession } from "../../types/chat.types";
import { saveConversation } from "../../services/conversation.service";
import { extensionService } from "@/shared/platform/extension.service";

interface UseMessageActionEventsProps {
  selectedTab: ChatSession | null;
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  currentConversationIdRef: React.MutableRefObject<string>;
  backendConversationIdRef: React.MutableRefObject<string>;
  saveConversation: (
    sessionId: number,
    folderPath: string | null,
    messages: Message[],
    conversationId?: string,
    session?: ChatSession,
    skipTimestampUpdate?: boolean,
    uiHidden?: boolean,
    backendConversationId?: string,
  ) => Promise<void>;
}

/**
 * Hook xử lý host message action events (markActionClicked, markActionFailed, markActionRejected).
 * Không sở hữu composer send/stop actions.
 */
export const useMessageActionEvents = ({
  selectedTab,
  messages,
  setMessages,
  currentConversationIdRef,
  backendConversationIdRef,
  saveConversation,
}: UseMessageActionEventsProps) => {
  useEffect(() => {
    let handlerCallCount = 0;

    const handleMessage = (event: MessageEvent) => {
      handlerCallCount++;
      const { command, actionId } = event.data;

      // P0-04C FIX: Extract side effects from updater
      if (command === "markActionClicked" && actionId) {
        const messageId = actionId.split("-action-")[0];
        if (messageId) {
          const updated = messages.map((m) => {
            if (m.id === messageId) {
              const currentClicked = m.clickedActions || [];
              if (!currentClicked.includes(actionId)) {
                return {
                  ...m,
                  clickedActions: [...currentClicked, actionId],
                };
              }
            }
            return m;
          });

          setMessages(updated);

          // Side effect after setState
          const sessionId = selectedTab?.sessionId || -1;
          const folderPath = selectedTab?.folderPath || null;
          saveConversation(
            sessionId,
            folderPath,
            updated,
            currentConversationIdRef.current,
            selectedTab || undefined,
            true,
            undefined,
            backendConversationIdRef.current,
          );
        }
      }

      if (command === "markActionFailed" && actionId) {
        const messageId = actionId.split("-action-")[0];
        if (messageId) {
          const updated = messages.map((m) => {
            if (m.id === messageId) {
              const currentClicked = m.clickedActions || [];
              if (!currentClicked.includes(actionId)) {
                return {
                  ...m,
                  clickedActions: [...currentClicked, actionId],
                };
              }
            }
            return m;
          });

          setMessages(updated);

          const sessionId = selectedTab?.sessionId || -1;
          const folderPath = selectedTab?.folderPath || null;
          saveConversation(
            sessionId,
            folderPath,
            updated,
            currentConversationIdRef.current,
            selectedTab || undefined,
            true,
            undefined,
            backendConversationIdRef.current,
          );
        }
      }

      if (command === "markActionRejected" && actionId) {
        const messageId = actionId.split("-action-")[0];
        if (messageId) {
          const updated = messages.map((m) => {
            if (m.id === messageId) {
              const currentRejected = m.rejectedActions || [];
              if (!currentRejected.includes(actionId)) {
                return {
                  ...m,
                  rejectedActions: [...currentRejected, actionId],
                };
              }
            }
            return m;
          });

          setMessages(updated);

          // Side effect after setState
          const sessionId = selectedTab?.sessionId || -1;
          const folderPath = selectedTab?.folderPath || null;
          saveConversation(
            sessionId,
            folderPath,
            updated,
            currentConversationIdRef.current,
            selectedTab || undefined,
            true,
            undefined,
            backendConversationIdRef.current,
          );
        }
      }
    };

    const disposers = [
      "markActionClicked",
      "markActionFailed",
      "markActionRejected",
    ].map((event) =>
      extensionService.onEvent(event, (data) =>
        handleMessage({ data } as MessageEvent),
      ),
    );

    return () => disposers.forEach((dispose) => dispose());
  }, [
    selectedTab,
    messages,
    setMessages,
    currentConversationIdRef,
    backendConversationIdRef,
  ]);
};