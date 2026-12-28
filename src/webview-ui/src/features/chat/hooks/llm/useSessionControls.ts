/**
 * ------------------------------------------------------------------
 * Session Controls Hook
 * ------------------------------------------------------------------
 * Reset phiên chat và dừng sinh phản hồi.
 *
 * Main functions:
 * - useSessionControls() : Trả về các hàm điều khiển phiên
 * ------------------------------------------------------------------
 */

import type React from "react";
import { useCallback, useEffect } from "react";
import { extensionService } from "@/shared/platform/extension.service";
import { deleteConversation } from "../../services/conversation_storage.service";
import type { Message } from "../../types/chat/message.types";
import type { useConversationRefs } from "./useConversationRefs";
import type { useStreamingState } from "./useStreamingState";

type Refs = ReturnType<typeof useConversationRefs>;
type Streaming = ReturnType<typeof useStreamingState>;

interface SessionControlsParams extends Pick<
  Refs,
  | "messagesRef"
  | "currentConversationIdRef"
  | "backendConversationIdRef"
  | "lastUsedModelRef"
  | "lastUsedAccountRef"
  | "qwenParentIdRef"
  | "userRequestCountRef"
  | "abortControllerRef"
> {
  isProcessingRef: Streaming["isProcessingRef"];
  setIsProcessingSync: Streaming["setIsProcessingSync"];
  dispatchStreaming: Streaming["dispatchStreaming"];
  setCurrentConversationId: (id: string) => void;
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
}

export const useSessionControls = ({
  messagesRef,
  currentConversationIdRef,
  backendConversationIdRef,
  lastUsedModelRef,
  lastUsedAccountRef,
  qwenParentIdRef,
  userRequestCountRef,
  abortControllerRef,
  isProcessingRef,
  setCurrentConversationId,
  setMessages,
  setIsProcessingSync,
  dispatchStreaming,
}: SessionControlsParams) => {
  /**
   * Reset all session state
   */
  const resetSession = useCallback(() => {
    currentConversationIdRef.current = "";
    backendConversationIdRef.current = "";
    messagesRef.current = [];
    lastUsedModelRef.current = null;
    lastUsedAccountRef.current = null;
    qwenParentIdRef.current = undefined;
    userRequestCountRef.current = 0;
    setCurrentConversationId("");
    setMessages([]);
    setIsProcessingSync(false);
    dispatchStreaming({ type: "STOP_ALL" });
  }, [setIsProcessingSync, dispatchStreaming]);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  /**
   * Stop generation
   */
  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    // Cleanup if first turn of new session
    let discarded = false;
    if (isProcessingRef.current && messagesRef.current.length <= 2) {
      const chatId = currentConversationIdRef.current;
      if (chatId) {
        discarded = true;
        deleteConversation(chatId);
        currentConversationIdRef.current = "";
        backendConversationIdRef.current = "";
        messagesRef.current = [];
        setCurrentConversationId("");
        setMessages([]);
        userRequestCountRef.current = 0;
      }
    }

    dispatchStreaming({ type: "STOP_ALL" });

    extensionService.postMessage({
      command: "stopCommand",
      actionId: "all",
      kill: true,
    });

    return discarded;
  }, [dispatchStreaming]);

  const setBackendConversationId = useCallback(
    (
      id: string,
      meta?: { providerId?: string; modelId?: string; accountId?: string },
    ) => {
      backendConversationIdRef.current = id;
      if (meta) {
        if (meta.providerId && meta.modelId) {
          lastUsedModelRef.current = {
            id: meta.modelId,
            providerId: meta.providerId,
          };
        }
        if (meta.accountId) {
          lastUsedAccountRef.current = { id: meta.accountId };
        }
      }
    },
    [backendConversationIdRef, lastUsedModelRef, lastUsedAccountRef],
  );

  return { resetSession, stopGeneration, setBackendConversationId };
};
