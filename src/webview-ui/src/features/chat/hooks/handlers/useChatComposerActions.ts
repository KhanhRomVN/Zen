import React, { useRef, useCallback, useEffect, useState } from "react";
import { Message } from "../../types/message.types";
import { ChatSession } from "../../types/chat.types";
import { extensionService } from "@/shared/platform/extension.service";
import { saveConversation } from "../../services/conversation.service";
import { useQueuedMessageStore } from "../../stores/queued_message.store";

interface UseChatComposerActionsProps {
  message: string;
  setMessage: (value: string) => void;
  uploadedFiles: any[];
  attachedItems: any[];
  invalidExternalFiles: any[];
  currentModelRef: React.MutableRefObject<any>;
  currentAccountRef: React.MutableRefObject<any>;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  clearDraft: () => void;
  clearFiles: () => void;
  clearAttachedItems: () => void;
  clearInvalidExternalFiles: () => void;
  undoStackRef: React.MutableRefObject<any[]>;
  undoIndexRef: React.MutableRefObject<number>;
  wrappedSendMessage: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipFirstRequestLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
  ) => Promise<void>;
  currentConversationId: string | null;
  messages: Message[];
  currentChat: ChatSession | null;
  stopGeneration: () => void;
  setIsProcessing: (value: boolean) => void;
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  isStoppedRef: React.MutableRefObject<boolean>;
  /** Đang bận (đợi response / chạy tool / question): handleSend sẽ đưa message vào hàng đợi thay vì gửi */
  isBusy?: boolean;
}

/**
 * Hook điều phối composer send/stop callbacks trong Chat boundary.
 * Không xử lý host-originated message action events.
 */
export const useChatComposerActions = ({
  message,
  setMessage,
  uploadedFiles,
  attachedItems,
  invalidExternalFiles,
  currentModelRef,
  currentAccountRef,
  textareaRef,
  clearDraft,
  clearFiles,
  clearAttachedItems,
  clearInvalidExternalFiles,
  undoStackRef,
  undoIndexRef,
  wrappedSendMessage,
  currentConversationId,
  messages,
  currentChat,
  stopGeneration,
  setIsProcessing,
  setMessages,
  isStoppedRef,
  isBusy = false,
}: UseChatComposerActionsProps) => {
  const isBusyRef = useRef(isBusy);
  isBusyRef.current = isBusy;
  const conversationIdRef = useRef(currentConversationId);
  conversationIdRef.current = currentConversationId;
  const renderCountRef = useRef(0);
  const sendCountRef = useRef(0);
  const stopCountRef = useRef(0);

  // 🚀 PERFORMANCE FIX: Use refs to avoid re-creating handleSend on every state change
  const messageRef = useRef(message);
  const uploadedFilesRef = useRef(uploadedFiles);
  const attachedItemsRef = useRef(attachedItems);
  const invalidExternalFilesRef = useRef(invalidExternalFiles);
  const wrappedSendMessageRef = useRef(wrappedSendMessage);
  const setMessageRef = useRef(setMessage);
  const clearDraftRef = useRef(clearDraft);
  const clearFilesRef = useRef(clearFiles);
  const clearAttachedItemsRef = useRef(clearAttachedItems);
  const clearInvalidExternalFilesRef = useRef(clearInvalidExternalFiles);

  // Sync refs with state — all deps go through refs, handleSend stays stable
  useEffect(() => {
    messageRef.current = message;
    uploadedFilesRef.current = uploadedFiles;
    attachedItemsRef.current = attachedItems;
    invalidExternalFilesRef.current = invalidExternalFiles;
    wrappedSendMessageRef.current = wrappedSendMessage;
    setMessageRef.current = setMessage;
    clearDraftRef.current = clearDraft;
    clearFilesRef.current = clearFiles;
    clearAttachedItemsRef.current = clearAttachedItems;
    clearInvalidExternalFilesRef.current = clearInvalidExternalFiles;
  }, [
    message,
    uploadedFiles,
    attachedItems,
    invalidExternalFiles,
    wrappedSendMessage,
    setMessage,
    clearDraft,
    clearFiles,
    clearAttachedItems,
    clearInvalidExternalFiles,
  ]);

  renderCountRef.current += 1;

  const handleSend = useCallback(
    (model: any, account: any) => {
      sendCountRef.current += 1;

      // 🚀 PERF: Read from refs instead of closure
      const currentMessage = messageRef.current;
      const currentFiles = uploadedFilesRef.current;
      const currentItems = attachedItemsRef.current;
      const currentInvalidFiles = invalidExternalFilesRef.current;

      // Check for invalid external files before sending
      if (currentInvalidFiles && currentInvalidFiles.length > 0) {
        console.error(`[Zen] handleSend | BLOCKED - has invalid files: ${currentInvalidFiles.length}`);
        console.error(`[Zen] handleSend | Invalid files:`, currentInvalidFiles);
        
        const hostApi = extensionService;
        const message = `Cannot send message due to invalid file(s):\n${currentInvalidFiles.map((f) => `• ${f.name}: ${f.reason}`).join("\n")}\n\nPlease remove these files and try again.`;
        if (hostApi) {
          hostApi.postMessage({
            command: "showError",
            message: message,
          });
        } else {
          alert(message);
        }
        return;
      }

      if (
        currentMessage.trim() ||
        currentFiles.length > 0 ||
        currentItems.length > 0
      ) {        
        // Filter out images with errors before sending
        const validFiles = currentFiles.filter((file: any) => !file.error);
        const errorFiles = currentFiles.filter((file: any) => file.error);

        // Log filtered files
        if (errorFiles.length > 0) {
          console.warn(`[Zen] handleSend | Removed files with errors:`, errorFiles);
        }

        // Use refs (not state) to get the latest model/account values.
        // This prevents stale closure: if the user changed model right before
        // pressing Send, the state update may not have propagated into this
        // callback yet, but the ref always reflects the latest value.
        if (isBusyRef.current) {
          useQueuedMessageStore
            .getState()
            .enqueue(conversationIdRef.current ?? "", currentMessage, [...validFiles, ...currentItems]);
          setMessageRef.current("");
          clearDraftRef.current();
          clearFilesRef.current();
          clearAttachedItemsRef.current();
          clearInvalidExternalFilesRef.current();
          undoStackRef.current = [];
          undoIndexRef.current = -1;
          if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
          }
          return;
        }

        const latestModel = model || currentModelRef.current;
        const latestAccount = account || currentAccountRef.current;

        wrappedSendMessageRef.current(
          currentMessage,
          [...validFiles, ...currentItems],
          latestModel,
          latestAccount,
          undefined,
          undefined,
          undefined,
        );
                
        setMessageRef.current("");
        clearDraftRef.current();
        clearFilesRef.current();
        clearAttachedItemsRef.current();
        clearInvalidExternalFilesRef.current();
        undoStackRef.current = [];
        undoIndexRef.current = -1;
        if (textareaRef.current) {
          textareaRef.current.style.height = "auto";
        }
        
      } else {
        console.warn(`[Zen] handleSend | BLOCKED - no message, files, or items to send`);
      }
      
    },
    [
      // 🚀 PERF: ALL deps via refs — handleSend is now PERMANENTLY STABLE
      currentModelRef,
      currentAccountRef,
      undoStackRef,
      undoIndexRef,
      textareaRef,
    ],
  );

  const handleStopGeneration = useCallback(() => {
    const callStartTime = performance.now();
    stopCountRef.current += 1;

    // P0-04B FINAL FIX: Compute new state outside updater from props.messages
    isStoppedRef.current = true;
    stopGeneration();
    setIsProcessing(false);

    // Find last uncancelled assistant message in current messages
    const lastAssistantIdx = [...messages].reduceRight(
      (found, m, i) =>
        found === -1 && m.role === "assistant" && !m.isCancelled ? i : found,
      -1,
    );

    // If no assistant message to cancel, do nothing (don't save, don't update state)
    if (lastAssistantIdx === -1) {
      return;
    }

    // Compute new state outside updater
    const updatedMessages = [...messages];
    updatedMessages[lastAssistantIdx] = {
      ...updatedMessages[lastAssistantIdx],
      isCancelled: true,
    };

    // Set state with direct value (not callback)
    setMessages(updatedMessages);

    // Save with same value (no updater, no ref)
    const sessionId = currentChat?.sessionId || -1;
    const folderPath = currentChat?.folderPath || null;
    saveConversation(
      sessionId,
      folderPath,
      updatedMessages,
      currentConversationId ?? undefined,
      currentChat || undefined,
      true,
    );
  }, [
    messages,
    stopGeneration,
    setIsProcessing,
    setMessages,
    currentChat,
    currentConversationId,
  ]);

  return {
    handleSend,
    handleStopGeneration,
  };
};