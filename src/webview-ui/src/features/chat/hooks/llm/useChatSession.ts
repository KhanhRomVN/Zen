import { isInteractionBlock } from "../../registries/tool_catalog";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMcpBrowserSessionWatch } from "../api/useMcpBrowserSessionWatch";
import { useMcpSessionStatus } from "@/features/composer/hooks/useMcpSessionStatus";
import { ProviderConnectionTypeStore } from "../../stores/provider_connection_type.store";
import {
  setMcpConversationScope,
  startMcpBridge,
  stopMcpBridge,
} from "../../mcp/mcp-bridge";
import { getMcpProjectId } from "../../utils/mcp-project-id.util";
import { useBackendConnection } from "@/context/BackendConnectionContext";
import { useModelAccount } from "@/shared/hooks/useModelAccount";
import { useWorkflowStore } from "../../stores/workflow.store";
import { useToolFormatSettings } from "@/shared/hooks/useToolFormatSettings";
import { useApiConfiguration } from "../api/useApiConfiguration";
import { useProviderCapabilities } from "../api/useProviderCapabilities";
import { useAccountUsageRefresh } from "../account/useAccountUsageRefresh";
import { useConversationCache } from "../conversation/useConversationCache";
import { useConversationOverrides } from "../conversation/useConversationOverrides";
import { useConversationRestore } from "../conversation/useConversationRestore";
import { useInitialMessage } from "../conversation/useInitialMessage";

import { useConversationFileStats } from "../messages/useConversationFileStats";
import { useMessageParsing } from "../messages/useMessageParsing";
import { useConversationPersistence } from "../conversation/useConversationPersistence";
import { useToolExecution } from "../tools/useToolExecution";
import { useChatLLM } from "./useChatLLM";
import { useChatSendMessage } from "../composer/useChatSendMessage";
import type { ConversationOverrides } from "../conversation/useConversationOverrides";
import type { ChatSession } from "../../types/chat/chat.types";
import {
  useAgentActivitySync,
  useAgentConversationSync,
  useAgentStatsSync,
  useAgentTabPresence,
  useOrchestratorConversationSync,
} from "../workflow/useAgentWorkflowSync";
import { useWorkflowInbox } from "../workflow/useWorkflowInbox";
import { ORCHESTRATOR_AGENT } from "../../agents/agent.registry";
import {
  needsHandoffReminder,
  buildHandoffReminder,
  buildErrorReport,
} from "../../agents/agent.registry";

export interface InitialMessageData {
  content: string;
  files: any[];
  model: any;
  account: any;
  conversationOverrides?: ConversationOverrides;
}

interface UseChatSessionOptions {
  currentChat: ChatSession | null;
  initialMessageData: InitialMessageData | null | undefined;
  onBack: (contentToReturn?: string) => void;
  onClearInitialData?: () => void;
  workflowAgentId?: string | null;
}

export const useChatSession = ({
  currentChat,
  initialMessageData,
  onBack,
  onClearInitialData,
  workflowAgentId: workflowAgentIdProp,
}: UseChatSessionOptions) => {
  const { apiUrl, isApiUrlReady, providers } = useApiConfiguration();
  const { apiUrl: backendApiUrl } = useBackendConnection();

  const isSubAgent =
    !!workflowAgentIdProp && workflowAgentIdProp !== ORCHESTRATOR_AGENT.id;
  const subAgentConfig = isSubAgent
    ? useWorkflowStore.getState().configs[workflowAgentIdProp as string]
    : undefined;

  const { currentModel, setCurrentModel, currentAccount, setCurrentAccount } =
    useModelAccount(currentChat?.folderPath, {
      initialModel: isSubAgent
        ? subAgentConfig?.model
        : initialMessageData?.model,
      initialAccount: isSubAgent
        ? subAgentConfig?.account
        : initialMessageData?.account,
      disableCache: isSubAgent,
    });

  const currentModelRef = useRef<any>(null);
  const currentAccountRef = useRef<any>(null);
  currentModelRef.current = currentModel;
  currentAccountRef.current = currentAccount;

  const isMcpProvider =
    ProviderConnectionTypeStore.get(currentModel?.providerId) === "mcp";
  const mcpFolderPath = currentChat?.folderPath ?? null;

  useEffect(() => {
    const mcpProjectId = mcpFolderPath ? getMcpProjectId(mcpFolderPath) : null;
    setMcpConversationScope(mcpProjectId);
    if (!isMcpProvider || !isApiUrlReady || !apiUrl) {
      stopMcpBridge();
      return;
    }
    void startMcpBridge(apiUrl);
    return () => {
      stopMcpBridge();
    };
  }, [isMcpProvider, isApiUrlReady, apiUrl, mcpFolderPath, providers]);

  const mcpSessionStatus = useMcpSessionStatus({
    apiUrl,
    providerId: currentModel?.providerId,
    email: currentAccount?.email,
    enabled:
      isMcpProvider && !!currentAccount?.email && !!currentModel?.providerId,
  });

  useMcpBrowserSessionWatch({
    apiUrl,
    providerId: currentModel?.providerId,
    email: currentAccount?.email,
    enabled:
      isMcpProvider &&
      !!currentAccount?.email &&
      !!currentModel?.providerId &&
      !mcpSessionStatus.isClosed &&
      mcpSessionStatus.isVerified,
    onLost: () => {
      console.warn("[ChatSession] MCP session lost, clearing account");
      setCurrentAccount(null as any);
    },
  });

  const { canRegenerate, getMaxInputTokens } = useProviderCapabilities({
    providers,
    currentAccount,
    currentModel,
  });

  const isStoppedRef = useRef(false);
  const scrollToBottomRef = useRef<(() => void) | null>(null);

  const setIsRestoredRef = useRef<(value: boolean) => void>(() => {});
  const revertParentMessageIdRef = useRef<string | null>(null);
  const [revertInput, setRevertInput] = useState<{
    value: string;
    nonce: number;
  } | null>(null);

  const {
    toolFormat: conversationToolFormat,
    setToolFormat: setConversationToolFormat,
    toggleToolFormat: handleToolFormatToggle,
  } = useToolFormatSettings(currentModel?.providerId, currentModel?.id);

  const {
    conversationTitle,
    setConversationTitle,
    restoredConversationOverrides,
    pendingConversationOverridesRef,
  } = useConversationOverrides({
    currentChat,
    initialMessageData,
    setConversationToolFormat,
  });

  const workflowAgentId =
    workflowAgentIdProp ??
    pendingConversationOverridesRef.current?.workflowAgentId ??
    restoredConversationOverrides?.workflowAgentId ??
    null;

  const handoffCtxRef = useRef<{
    messages: () => any[];
    send: (...args: any[]) => unknown;
  } | null>(null);

  const handleTurnComplete = useCallback(() => {
    const ctx = handoffCtxRef.current;
    if (!isSubAgent || !ctx || isStoppedRef.current) return;
    if (!needsHandoffReminder(ctx.messages())) return;
    // ASSUMED: defer one tick so the finished turn releases its processing state first
    setTimeout(() => {
      void ctx.send(
        buildHandoffReminder(conversationToolFormat),
        undefined,
        currentModelRef.current,
        currentAccountRef.current,
        true,
        undefined,
        true,
      );
    }, 0);
  }, [isSubAgent, conversationToolFormat]);

  // handleToolRequest khai báo sau useChatLLM nên đi qua ref để callback giữ identity
  const handleToolRequestRef = useRef<
    ((actions: any, msg: any, isAuto?: boolean) => unknown) | null
  >(null);
  const onToolRequest = useCallback(
    (actions: any, msg: any, isAuto?: boolean) => {
      handleToolRequestRef.current?.(actions, msg, isAuto);
    },
    [],
  );

  const {
    messages,
    setMessages,
    messagesRef,
    isProcessing,
    setIsProcessing,
    isStreaming,
    isContinuing,
    currentConversationId,
    setCurrentConversationId,
    currentConversationIdRef,
    sendMessage,
    stopGeneration,
    resetSession,
    setBackendConversationId,
    handleSelectOption,
  } = useChatLLM({
    apiUrl,
    selectedTab: currentChat,
    conversationOverrides: {
      ...(pendingConversationOverridesRef.current ??
        restoredConversationOverrides),
      toolFormat: conversationToolFormat,
      workflowAgentId,
    },
    onToolRequest,
    onConversationTitleChange: setConversationTitle,
    onTurnComplete: handleTurnComplete,
    onRequestError: (error: string) => {
      if (!isSubAgent || !workflowAgentId || isStoppedRef.current) return;
      useWorkflowStore
        .getState()
        .deliver(
          workflowAgentId,
          ORCHESTRATOR_AGENT.id,
          buildErrorReport(error),
        );
    },
  });

  useAccountUsageRefresh({
    accountId: currentAccount?.id,
    backendApiUrl,
    isStreaming,
    setCurrentAccount,
  });

  const { wrappedSendMessage } = useChatSendMessage({
    sendMessage,
    currentConversationId,
    workflowAgentId,
    isStoppedRef,
    scrollToBottomRef,
    revertParentMessageIdRef,
    setIsRestoredRef,
  });

  useInitialMessage({
    initialMessageData,
    sessionId: currentChat?.sessionId,
    isApiUrlReady,
    sendMessage,
    onClearInitialData,
    resetSession,
    setCurrentModel,
    setCurrentAccount,
  });

  const { executionState, toolOutputs, setToolOutputs, handleToolRequest } =
    useToolExecution({
      conversationIdRef: currentConversationIdRef,
      messagesRef: messagesRef,
      isStoppedRef: isStoppedRef,
      toolFormat: conversationToolFormat,
      getMaxInputTokens,
      workflowAgentId,
      sendMessage: (
        content: string,
        files: any[] | undefined,
        model: any,
        account: any,
        skipLogic: boolean | undefined,
        actionIds: string[] | undefined,
        uiHidden: boolean | undefined,
      ) =>
        wrappedSendMessage(
          content,
          files,
          model,
          account,
          skipLogic,
          actionIds,
          uiHidden,
        ),
    });

  handleToolRequestRef.current = handleToolRequest;
  handoffCtxRef.current = {
    messages: () => messagesRef.current,
    send: wrappedSendMessage,
  };

  useAgentTabPresence(workflowAgentId);
  useOrchestratorConversationSync(
    workflowAgentId,
    currentConversationId,
    currentModel,
    currentAccount,
  );
  useAgentConversationSync(workflowAgentId, currentConversationId);
  useAgentStatsSync(workflowAgentId, messages);

  const {
    isLoadingConversation,
    isRestored,
    setIsRestored,
    handleRevertConversation,
  } = useConversationRestore({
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
  });
  setIsRestoredRef.current = setIsRestored;

  const parsedMessages = useMessageParsing(
    messages,
    isStreaming,
    conversationToolFormat,
  );
  useAgentActivitySync({
    agentId: workflowAgentId,
    isProcessing,
    isStreaming,
    executionStatus: executionState.status,
    parsedMessages,
    toolOutputs,
  });
  const lastParsedMessage = parsedMessages[parsedMessages.length - 1];
  const activityState = useWorkflowStore((s) =>
    workflowAgentId ? s.activity[workflowAgentId]?.state : undefined,
  );
  // ASSUMED: chỉ nhận tin khi agent rảnh: không stream/chờ response, không chạy tool, không chờ duyệt, không ở QuestionUI
  // ASSUMED: có conversationId mà messages còn rỗng nghĩa là đang restore, chưa được nhận tin vì sẽ bị coi là req1
  const inboxBlocked =
    isLoadingConversation ||
    isStreaming ||
    isProcessing ||
    (!!currentConversationId && messages.length === 0) ||
    (activityState !== undefined && activityState !== "idle") ||
    (lastParsedMessage?.role === "assistant" &&
      !!lastParsedMessage.parsed?.contentBlocks?.some((b: any) =>
        isInteractionBlock(b.type),
      ));

  useWorkflowInbox({
    agentId: workflowAgentId,
    isProcessing,
    sendMessage: wrappedSendMessage,
    fallbackModel: currentModel,
    fallbackAccount: currentAccount,
    blocked: inboxBlocked,
  });

  const conversationFileStats = useConversationFileStats(parsedMessages);

  const memoizedHandleToolRequest = useCallback(
    (actions: any, msg: any, isAuto?: boolean) => {
      handleToolRequest(actions, msg, isAuto);
    },
    [handleToolRequest],
  );

  useConversationCache({
    currentConversationId,
    messages,
    isStreaming,
    currentModel,
    currentAccount,
    toolOutputs,
    conversationFileStats,
  });

  useConversationPersistence({
    currentConversationId,
    currentChat,
    messages,
    toolOutputs,
    conversationFileStats,
  });

  return {
    workflowAgentId,
    providers,
    currentModel,
    setCurrentModel,
    currentAccount,
    setCurrentAccount,
    currentModelRef,
    currentAccountRef,
    canRegenerate,
    conversationTitle,
    conversationToolFormat,
    handleToolFormatToggle,
    messages,
    setMessages,
    parsedMessages,
    isProcessing,
    setIsProcessing,
    isStreaming,
    isContinuing,
    currentConversationId,
    stopGeneration,
    handleSelectOption,
    wrappedSendMessage,
    memoizedHandleToolRequest,
    executionState,
    toolOutputs,
    setToolOutputs,
    isLoadingConversation,
    isRestored,
    setIsRestored,
    handleRevertConversation,
    revertInput,
    isStoppedRef,
    scrollToBottomRef,
  };
};

export type ChatSessionState = ReturnType<typeof useChatSession>;
