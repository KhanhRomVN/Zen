/**
 * ------------------------------------------------------------------
 * Use Conversation Restore
 * ------------------------------------------------------------------
 * Điều phối lifecycle restore, host event (commit error) và revert/clear conversation.
 * Logic thuần nằm ở services/conversation_restore.service.ts.
 *
 * Main features:
 * - useConversationRestore : Hook restore + revert + clear conversation
 * ------------------------------------------------------------------
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { getFileMutationToolNames } from "../../registries/tool_catalog";
import { Message } from "../../types/chat/message.types";
import { ChatSession } from "../../types/chat/chat.types";
import { ConversationCache } from "../../stores/conversation_cache.store";
import { deleteConversation } from "../../services/conversation_storage.service";
import {
  buildCommitErrorMessage,
  computeRevert,
  deriveRestoredSession,
  getFirstUserContent,
  mapRestoredMessages,
  readRevertParent,
  writeRevertParent,
} from "../../services/conversation_restore.service";
import { extensionService } from "@/shared/platform/extension.service";

interface UseConversationRestoreProps {
  currentChat: ChatSession | null;
  currentConversationId: string;
  currentConversationIdRef: React.MutableRefObject<string>;
  messagesRef: React.MutableRefObject<Message[]>;
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  setIsProcessing: (val: boolean) => void;
  setToolOutputs: React.Dispatch<
    React.SetStateAction<
      Record<string, { output: string; isError: boolean; terminalId?: string }>
    >
  >;
  setBackendConversationId: (id: string, meta?: any) => void;
  setCurrentConversationId: (id: string) => void;
  setCurrentModel: (model: any) => void;
  setCurrentAccount: (account: any) => void;
  onBack: (contentToReturn?: string) => void;
  revertParentMessageIdRef: React.MutableRefObject<string | null>;
  setRevertInput: React.Dispatch<
    React.SetStateAction<{ value: string; nonce: number } | null>
  >;
}

export const useConversationRestore = ({
  currentChat,
  currentConversationId,
  currentConversationIdRef,
  messagesRef,
  setMessages,
  setIsProcessing,
  setToolOutputs,
  setBackendConversationId,
  setCurrentConversationId,
  setCurrentModel,
  setCurrentAccount,
  onBack,
  revertParentMessageIdRef,
  setRevertInput,
}: UseConversationRestoreProps) => {
  const [isLoadingConversation, setIsLoadingConversation] =
    useState<boolean>(true);
  const [isRestored, setIsRestored] = useState<boolean>(false);
  const revertMessageIdRef = useRef<string | null>(null);
  const loadRequestIdRef = useRef<string | null>(null);

  // Load conversation (cache hit hoặc yêu cầu host)
  useEffect(() => {
    const load = async () => {
      if (!currentChat) {
        if (currentConversationIdRef.current) {
          return;
        }
        setMessages([]);
        setIsLoadingConversation(false);
        setIsProcessing(false);
        setIsRestored(false);
        return;
      }

      setIsLoadingConversation(true);
      setIsRestored(false);
      const convId = (currentChat as any).conversationId;
      if (convId) {
        const cached = ConversationCache.get(convId);
        if (cached) {
          setMessages(cached.messages);
          if (
            cached.toolOutputs &&
            Object.keys(cached.toolOutputs).length > 0
          ) {
            setToolOutputs(cached.toolOutputs);
          }

          const pendingParent = readRevertParent(convId);
          if (pendingParent) {
            revertParentMessageIdRef.current = pendingParent;
          }
          setIsRestored(cached.messages.length > 0);
          currentConversationIdRef.current = cached.conversationId;
          setCurrentConversationId(cached.conversationId);
          if (cached.backendConversationId) {
            setBackendConversationId(cached.backendConversationId);
          }
          if (cached.currentModel) {
            // _restored: chỉ dùng cho hội thoại này, không ghi đè lựa chọn ở Home
            setCurrentModel({ ...cached.currentModel, _restored: true });
          }
          if (cached.currentAccount) {
            setCurrentAccount({ ...cached.currentAccount, _restored: true });
          }
          setIsLoadingConversation(false);
          return;
        }

        const requestId = `conv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        loadRequestIdRef.current = requestId;
        extensionService.postMessage({
          command: "getConversation",
          conversationId: convId,
          requestId,
        });
      } else {
        setMessages([]);
        setCurrentConversationId("");
        setIsLoadingConversation(false);
      }
    };
    load();
  }, [currentChat?.sessionId, (currentChat as any)?.conversationId]);

  // Nhận kết quả restore từ host
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data.command !== "conversationResult") return;

      // P0-07 FIX: Guard stale responses with loadRequestIdRef
      if (data.requestId !== loadRequestIdRef.current) {
        return;
      }
      loadRequestIdRef.current = null;

      if (data.data?.messages) {
        const restoredMessages = mapRestoredMessages(data.data.messages);
        setMessages(restoredMessages);

        if (
          data.data.toolOutputs &&
          Object.keys(data.data.toolOutputs).length > 0
        ) {
          setToolOutputs(data.data.toolOutputs);
        }

        const pendingParent = readRevertParent(data.data?.conversationId);
        if (pendingParent) {
          revertParentMessageIdRef.current = pendingParent;
        }

        if (data.data.messages.length > 0) {
          setIsRestored(true);
        }
        if (data.data.conversationId) {
          currentConversationIdRef.current = data.data.conversationId;
          setCurrentConversationId(data.data.conversationId);

          const { backendId, restoredMeta, model, account } =
            deriveRestoredSession(restoredMessages, data.data);

          setBackendConversationId(backendId, restoredMeta);
          if (model) {
            setCurrentModel({ ...model, _restored: true });
            if (account) setCurrentAccount({ ...account, _restored: true });
          }

          ConversationCache.set(data.data.conversationId, {
            messages: restoredMessages,
            conversationId: data.data.conversationId,
            backendConversationId: backendId,
            currentModel: model,
            currentAccount: account,
            toolOutputs: data.data.toolOutputs,
            conversationFileStats: data.data.conversationFileStats,
          });
        }
      }
      setIsLoadingConversation(false);
      setIsProcessing(false);
    };
    extensionService.addMessageListener(handler);
    return () => {
      // P0-07 FIX: Always remove listener on cleanup
      extensionService.removeMessageListener(handler);
      loadRequestIdRef.current = null;
    };
  }, [currentConversationId]);

  // Host event: lỗi commit/push
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data.command !== "commitError") return;

      const errorMsg = data.error || "Unknown git error";
      setMessages((prev) => [...prev, buildCommitErrorMessage(errorMsg)]);
      extensionService.postMessage({
        command: "showError",
        message: `Lỗi commit/push: ${errorMsg.substring(0, 200)}${errorMsg.length > 200 ? "..." : ""}`,
      });
    };
    extensionService.addMessageListener(handler);
    return () => extensionService.removeMessageListener(handler);
  }, []);

  // Host event: kết quả revert
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data.conversationId !== currentConversationId) return;

      if (data.command === "conversationRevertedError") {
        console.error(
          "[REVERT-DEBUG] Received conversationRevertedError from extension:",
          data.error,
        );
        setIsLoadingConversation(false);
        revertMessageIdRef.current = null;
        return;
      }

      if (data.command !== "conversationReverted") return;

      const targetId = revertMessageIdRef.current;
      revertMessageIdRef.current = null;

      if (targetId === "__first__") {
        const content = getFirstUserContent(messagesRef.current);
        deleteConversation(currentConversationId);
        setMessages([]);
        setIsLoadingConversation(false);
        onBack(content);
        return;
      }

      const result = computeRevert(messagesRef.current, targetId);
      if (!result) {
        setIsLoadingConversation(false);
        setIsProcessing(false);
        return;
      }

      revertParentMessageIdRef.current = result.parentMessageId;
      setMessages(result.reverted);
      writeRevertParent(currentConversationId, result.parentMessageId);
      setRevertInput({ value: result.content, nonce: Date.now() });

      const existing = ConversationCache.get(currentConversationId);
      ConversationCache.set(currentConversationId, {
        messages: result.reverted,
        conversationId: currentConversationId,
        backendConversationId: existing?.backendConversationId,
        currentModel: existing?.currentModel,
        currentAccount: existing?.currentAccount,
      });

      setIsLoadingConversation(false);
      setIsProcessing(false);
    };
    extensionService.addMessageListener(handler);
    return () => extensionService.removeMessageListener(handler);
  }, [currentConversationId]);


  const handleRevertConversation = useCallback(
    (messageId: string, timestamp: number) => {
      if (!currentConversationId) {
        console.warn(
          "[REVERT-DEBUG] handleRevertConversation: no currentConversationId, aborting",
        );
        return;
      }
      const visibleUserMessages = messagesRef.current.filter(
        (m) => !m.uiHidden && !m.isCancelled && m.role === "user",
      );
      const isFirstMessage =
        visibleUserMessages.length > 0 &&
        visibleUserMessages[0].id === messageId;
      revertMessageIdRef.current = isFirstMessage ? "__first__" : messageId;
      setIsLoadingConversation(true);
      extensionService.postMessage({
        command: "revertConversation",
        conversationId: currentConversationId,
        messageId,
        timestamp,
        fileMutationTools: getFileMutationToolNames(),
      });
    },
    [currentConversationId, messagesRef],
  );

  return {
    isLoadingConversation,
    isRestored,
    setIsRestored: setIsRestored as React.Dispatch<
      React.SetStateAction<boolean>
    >,
    setIsLoadingConversation: setIsLoadingConversation as React.Dispatch<
      React.SetStateAction<boolean>
    >,
    handleRevertConversation,

    setRevertInput,
  };
};