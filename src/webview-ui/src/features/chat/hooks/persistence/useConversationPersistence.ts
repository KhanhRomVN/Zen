import { useEffect, useRef } from "react";
import { Message } from "../../types/chat/message.types";
import { ChatSession } from "../../types/chat/chat.types";
import { saveConversation } from "../../services/conversation.service";

interface UseConversationPersistenceProps {
  currentConversationId: string | null;
  currentChat: ChatSession | null;
  messages: Message[];
  toolOutputs: any;
  conversationFileStats: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
  };
}

/**
 * Hook to persist conversation data to storage
 */
export const useConversationPersistence = ({
  currentConversationId,
  currentChat,
  messages,
  toolOutputs,
  conversationFileStats,
}: UseConversationPersistenceProps) => {



  // Persist toolOutputs
  useEffect(() => {
    const effectStartTime = performance.now();

    if (!currentConversationId || Object.keys(toolOutputs).length === 0) {
      return;
    }


    const sessionId = currentChat?.sessionId || -1;
    const folderPath = currentChat?.folderPath || null;
    saveConversation(
      sessionId,
      folderPath,
      messages,
      currentConversationId,
      currentChat || undefined,
      true,
      undefined,
      undefined,
      toolOutputs,
    );
  }, [toolOutputs, currentConversationId, currentChat]);


  // Persist conversationFileStats
  useEffect(() => {
    const effectStartTime = performance.now();

    if (!currentConversationId || conversationFileStats.totalFiles === 0) {
      return;
    }


    const sessionId = currentChat?.sessionId || -1;
    const folderPath = currentChat?.folderPath || null;
    saveConversation(
      sessionId,
      folderPath,
      messages,
      currentConversationId,
      currentChat || undefined,
      true,
      undefined,
      undefined,
      undefined,
      conversationFileStats,
    );
  }, [conversationFileStats, currentConversationId, currentChat]);
};
