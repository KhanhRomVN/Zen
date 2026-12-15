import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMcpHeartbeat } from '../api/useMcpHeartbeat';
import { useMcpSessionStatus } from '@/features/composer/hooks/useMcpSessionStatus';
import { ProviderConnectionStore } from '../../stores/provider_connection.store';
import { setMcpConversationScope, startMcpBridge, stopMcpBridge } from '../../mcp/mcp_bridge';
import { getMcpProjectId } from '../../mcp/project-id';
import { useBackendConnection } from '@/context/BackendConnectionContext';
import { useModelAccount } from '@/shared/hooks/useModelAccount';
import { useWorkflowStore } from '../../stores/workflow.store';
import {
  buildErrorReport,
  buildHandoffReminder,
  needsHandoffReminder,
} from '../../utils/handoff.util';
import { useToolFormatSettings } from '@/shared/hooks/useToolFormatSettings';
import { useApiConfiguration } from '../api/useApiConfiguration';
import { useProviderCapabilities } from '../api/useProviderCapabilities';
import { useAccountUsageRefresh } from '../account/useAccountUsageRefresh';
import { useConversationCache } from '../cache/useConversationCache';
import { useConversationOverrides } from '../conversation/useConversationOverrides';
import { useConversationRestore } from '../conversation/useConversationRestore';
import { useInitialMessage } from '../conversation/useInitialMessage';
import { useConversationInsights } from '../messages/useConversationInsights';
import { useFileStats } from '../messages/useFileStats';
import { useMessageParsing } from '../messages/useMessageParsing';
import { useConversationPersistence } from '../persistence/useConversationPersistence';
import { useToolExecution } from '../tools/useToolExecution';
import { useWorkspaceData } from '../workspace/useWorkspaceData';
import { useChatLLM } from './useChatLLM';
import { useChatSendMessage } from './useChatSendMessage';
import type { ConversationOverrides } from '../conversation/useConversationOverrides';
import type { ChatSession } from '../../types/chat.types';
import {
  useAgentActivitySync,
  useAgentConversationSync,
  useAgentStatsSync,
  useAgentTabPresence,
  useOrchestratorConversationSync,
  useWorkflowInbox,
} from '../workflow/useWorkflowInbox';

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

  const isSubAgent = !!workflowAgentIdProp && workflowAgentIdProp !== 'orchestrator';
  const subAgentConfig = isSubAgent
    ? useWorkflowStore.getState().configs[workflowAgentIdProp as string]
    : undefined;

  const { currentModel, setCurrentModel, currentAccount, setCurrentAccount } = useModelAccount(
    currentChat?.folderPath,
    {
      initialModel: isSubAgent ? subAgentConfig?.model : initialMessageData?.model,
      initialAccount: isSubAgent ? subAgentConfig?.account : initialMessageData?.account,
      disableCache: isSubAgent,
    },
  );

  const currentModelRef = useRef<any>(null);
  const currentAccountRef = useRef<any>(null);
  currentModelRef.current = currentModel;
  currentAccountRef.current = currentAccount;

  const isMcpProvider = ProviderConnectionStore.get(currentModel?.providerId) === 'mcp';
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
    enabled: isMcpProvider && !!currentAccount?.email && !!currentModel?.providerId,
  });

  useMcpHeartbeat({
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
      console.warn('[ChatSession] MCP session lost, clearing account');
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
  const setToolOutputsRef = useRef<any>(null);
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
    conversationToolOverrides,
    handleToolAction,
    handleSelectOption,
  } = useChatLLM({
    apiUrl,
    selectedTab: currentChat,
    conversationOverrides: {
      ...(pendingConversationOverridesRef.current ?? restoredConversationOverrides),
      toolFormat: conversationToolFormat,
      workflowAgentId,
    },
    onToolRequest: (actions, assistantMessage, isAutoTrigger, actionType) =>
      handleToolRequest(
        actions,
        assistantMessage,
        isAutoTrigger,
        conversationToolOverrides,
        actionType,
      ),
    onMalformedTool: (actionId, toolName, errorMessage, errorCode) => {
      if (setToolOutputsRef.current) {
        setToolOutputsRef.current((prev: any) => ({
          ...prev,
          [actionId]: {
            output: `${errorCode}: ${errorMessage}`,
            isError: true,
            originalError: `${errorCode}: ${errorMessage}`,
          },
        }));
      } else {
        console.warn('[Zen][onMalformedTool] ⚠️ setToolOutputsRef.current is null!');
      }
    },
    onConversationTitleChange: (title) => {
      setConversationTitle(title);
    },
    onTurnComplete: handleTurnComplete,
    onRequestError: (error: string) => {
      if (!isSubAgent || !workflowAgentId || isStoppedRef.current) return;
      useWorkflowStore.getState().deliver(workflowAgentId, 'orchestrator', buildErrorReport(error));
    },
  });

  useAccountUsageRefresh({
    accountId: currentAccount?.id,
    backendApiUrl,
    isStreaming,
    setCurrentAccount,
  });

  useWorkspaceData();

  const { wrappedSendMessage, memoizedWrappedSendMessage } = useChatSendMessage({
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

  const {
    executionState,
    toolOutputs,
    setToolOutputs,
    terminalStatus,
    handleToolRequest,
    singleLineReviewActions,
    confirmSingleLineAction,
    rejectSingleLineAction,
    dangerousCommands,
    proceedDangerousCommand,
    cancelDangerousCommand,
  } = useToolExecution({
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
    ) => wrappedSendMessage(content, files, model, account, skipLogic, actionIds, uiHidden),
  });
  setToolOutputsRef.current = setToolOutputs;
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

  const { isLoadingConversation, isRestored, setIsRestored, handleRevertConversation } =
    useConversationRestore({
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

  const parsedMessages = useMessageParsing(messages, isStreaming, conversationToolFormat);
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
    (activityState !== undefined && activityState !== 'idle') ||
    (lastParsedMessage?.role === 'assistant' &&
      !!lastParsedMessage.parsed?.contentBlocks?.some((b: any) => b.type === 'question'));

  useWorkflowInbox({
    agentId: workflowAgentId,
    isProcessing,
    sendMessage: wrappedSendMessage,
    fallbackModel: currentModel,
    fallbackAccount: currentAccount,
    blocked: inboxBlocked,
  });
  useConversationInsights(parsedMessages);
  const conversationFileStats = useFileStats(messages);

  // P0-08 FIX: Use messages array itself as dependency, not .length heuristic
  const memoizedMessages = useMemo(() => messages, [messages]);
  // P0-08 FIX: Include providerId in dependencies
  const memoizedCurrentModel = useMemo(
    () => currentModel,
    [currentModel?.id, currentModel?.name, currentModel?.providerId],
  );
  // P0-08 FIX: Include email and provider_id in dependencies
  const memoizedCurrentAccount = useMemo(
    () => currentAccount,
    [currentAccount?.id, currentAccount?.email, currentAccount?.provider_id],
  );
  // P0-08 FIX: Use toolOutputs object itself as dependency
  const memoizedToolOutputs = useMemo(() => toolOutputs, [toolOutputs]);

  const memoizedHandleToolRequest = useCallback(
    (actions: any, msg: any, isAuto?: boolean, type?: any) => {
      handleToolRequest(actions, msg, isAuto, conversationToolOverrides, type);
    },
    [handleToolRequest, conversationToolOverrides],
  );

  useConversationCache({
    currentConversationId,
    messages: memoizedMessages,
    isStreaming,
    currentModel: memoizedCurrentModel,
    currentAccount: memoizedCurrentAccount,
    toolOutputs: memoizedToolOutputs,
    conversationFileStats,
  });

  useConversationPersistence({
    currentConversationId,
    currentChat,
    messages,
    toolOutputs,
    singleLineReviewActions,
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
    handleToolAction,
    handleSelectOption,
    wrappedSendMessage,
    memoizedWrappedSendMessage,
    memoizedHandleToolRequest,
    executionState,
    toolOutputs,
    setToolOutputs,
    terminalStatus,
    singleLineReviewActions,
    confirmSingleLineAction,
    rejectSingleLineAction,
    dangerousCommands,
    proceedDangerousCommand,
    cancelDangerousCommand,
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
