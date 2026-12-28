import { getEntryAgentId } from "@/features/chat/agents/agent.registry";
import * as React from "react";


import { useBackendConnection } from "@/context/BackendConnectionContext";
import { useSettings } from "@/context/SettingsContext";
import { useModelPromptSettings } from "@/features/composer/hooks/useModelPromptSettings";
import { useDbFetch } from "@/shared/hooks/useDbFetch";
import { useAccountStats } from "@/shared/hooks/useAccountStats";
import type { ComposerProps } from "../types/composer.types";
import { useModelAccountSync } from "./useModelAccountSync";
import { useCapabilityToggleSync } from "./useCapabilityToggleSync";
import { useToggleState } from "./useToggleState";
import { useModelCapabilities, useProvidersConfig } from "./useModelConfig";
import { useTextareaAutoResize } from "./useTextareaAutoResize";
import { useModelSelection } from "./useModelSelection";
import {
  isSubAgentScope,
  useAgentScope,
} from "@/features/chat/contexts/agent-scope.context";
import { useComposerEditor } from "./useComposerEditor";
import { useAccountPresence } from "./useAccountPresence";
import { useMcpSessionStatus } from "./useMcpSessionStatus";
import { useProviders } from "./useProviders";
import { useEffortSelection } from "./useEffortSelection";
import { useMessageTokenCount } from "./useMessageTokenCount";

export const useComposerController = (props: ComposerProps) => {
  const {
    message,
    setMessage,
    isHistoryMode = false,
    attachedItems = [],
    textareaRef,
    handleTextareaChange,
    handleSend,
    folderPath,
    isConversationStarted,
    currentModel,
    setCurrentModel,
    currentAccount,
    setCurrentAccount,
    isProcessing,
    showBrowserWarning = false,
    isLaunchingBrowser = false,
  } = props;

    // 🔍 PERFORMANCE DEBUG LOGS
    const renderCountRef = React.useRef(0);
    renderCountRef.current++;

    // Removed Prompt History Navigation to restore default ArrowUp/ArrowDown behavior

    const { editorRef, mention, onSendMessage, syncEditorToMessage } =
      useComposerEditor({
      message,
      setMessage,
      textareaRef,
      handleTextareaChange,
      handleSend,
      currentModel,
      currentAccount,
    });

    const { isConnected, isElaraMismatch, apiUrl } = useBackendConnection();
    const { aiLanguage: preferredLanguage } = useSettings();

    // systemPromptMode + promptLengthMode: per provider+model, fallback về global
    const {
      systemPromptMode,
      setSystemPromptMode,
      promptLengthMode,
      setPromptLengthMode,
    } = useModelPromptSettings(currentModel?.providerId, currentModel?.id);

    const dbFetch = useDbFetch();
    const [showModelDrawer, setShowModelDrawer] = React.useState(false);
    const {
      providers,
      setProviders,
      isLoadingProviders,
      fetchProviders,
      refreshProviders,
      providersScope,
    } = useProviders({ dbFetch, showModelDrawer });

    // Use custom hooks
    const [isThinking, toggleThinking, setIsThinking] = useToggleState(
      "zen-thinking-enabled",
    );
    const [isSearch, toggleSearch, setIsSearch] =
      useToggleState("zen-search-enabled");

    const agentScope = useAgentScope();
    const isSubAgent = isSubAgentScope(agentScope);

    const { isLoadingCache, pendingAccountIdRef } = useModelSelection(
      folderPath,
      setCurrentModel,
      setCurrentAccount,
      currentModel,
      currentAccount,
      isSubAgent,
    );

    React.useEffect(() => {
      if (isSubAgent && agentScope.isActive && (!currentModel || !currentAccount)) {
        setShowModelDrawer(true);
      }
    }, [isSubAgent, agentScope.isActive, currentModel, currentAccount]);

    useAccountPresence({ currentAccount, folderPath, apiUrl, dbFetch });

    const isMcpProviderModel =
      (providers as any[] | undefined)?.find(
        (p: any) =>
          String(p?.provider_id).toLowerCase() ===
          String(currentModel?.providerId).toLowerCase(),
      )?.connection_type === "mcp";
    const mcpSession = useMcpSessionStatus({
      apiUrl,
      providerId: currentModel?.providerId,
      email: currentAccount?.email,
      profileFolder: currentAccount?.profile_folder,
      enabled: isMcpProviderModel && !!currentAccount?.id,
    });

    const { currentProviderConfig, currentModelConfig } = useProvidersConfig(
      currentModel,
      providers,
    );

    const {
      showThinkingButton,
      showSearchButton,
      supportsUpload,
      supportsImageGenerator,
      supportsVideoGenerator,
      supportsDeepResearch,
    } = useModelCapabilities(
      currentModel,
      currentModelConfig,
      currentProviderConfig,
    );

    useTextareaAutoResize(textareaRef, message);

    const displayModel = React.useMemo(() => {
      return currentModel || null;
    }, [currentModel]);

    const displayAccount = React.useMemo(() => {
      return currentAccount || null;
    }, [currentAccount]);

    const { effortInfo, handleEffortChange } = useEffortSelection({
      providers,
      currentModel,
      setCurrentModel,
    });

    // Fetch live stats từ /v1/accounts/:id để triggerUI luôn có usage mới nhất
    // refreshInterval=30000: cập nhật mỗi 30s khi drawer mở (bug fix: triggerUI dùng data cũ)
    useAccountStats({
      accountId: currentAccount?.id,
      onStats: (freshAccount) => {
        setCurrentAccount((prev: any) => ({ ...prev, ...freshAccount }));
      },
      refreshInterval: 30_000,
    });

    // Dynamic placeholder text
    const placeholderText = React.useMemo(() => {
      if (isHistoryMode) {
        return "History mode - enter a search query";
      }
      if (!isConnected) {
        return "Connecting to backend...";
      }
      if (isLoadingCache) {
        return "Loading cache...";
      }
      if (isProcessing) {
        return "Processing...";
      }
      if (!currentModel) {
        return "Select a model to start";
      }
      if (!currentAccount) {
        return "Select an account to start";
      }

      // Default: concise single-line placeholder, no emoji
      return "Type a message...";
    }, [
      isHistoryMode,
      isConnected,
      isLoadingCache,
      isProcessing,
      currentModel,
      currentAccount,
      supportsUpload,
      showThinkingButton,
      showSearchButton,
    ]);

    const { messageTokenCount, maxInputTokens, isTokenLimitExceeded } =
      useMessageTokenCount({
        message,
        attachedItems,
        isConversationStarted,
        preferredLanguage,
        promptLengthMode,
        systemPromptMode,
        folderPath,
        currentModel,
        currentModelConfig,
        workflowAgentId: getEntryAgentId(props.workflowMode),
      });


    // Close model drawer when user navigates to another panel (Accounts, Settings, etc.)
    // so the drawer doesn't linger behind when they come back.
    React.useEffect(() => {
      const handler = () => setShowModelDrawer(false);
      window.addEventListener("zen:panel-change", handler);
      return () => window.removeEventListener("zen:panel-change", handler);
    }, []);

    useModelAccountSync({
      providers,
      isLoadingCache,
      currentModel,
      currentAccount,
      setCurrentModel,
      setCurrentAccount,
      dbFetch,
      pendingAccountIdRef,
    });

    useCapabilityToggleSync({
      providers,
      currentModel,
      currentModelConfig,
      currentProviderConfig,
      isThinking,
      isSearch,
      setIsThinking,
      setIsSearch,
    });


    // TRACK PROPS CHANGES - removed for performance

    return {
      mention,
      editorRef,
      syncEditorToMessage,
      onSendMessage,
      isConnected,
      isElaraMismatch,
      apiUrl,
      preferredLanguage,
      systemPromptMode,
      setSystemPromptMode,
      promptLengthMode,
      setPromptLengthMode,
      showModelDrawer,
      setShowModelDrawer,
      providers,
      isLoadingProviders,
      refreshProviders,
      providersScope,
      isThinking,
      toggleThinking,
      isSearch,
      toggleSearch,
      isLoadingCache,
      currentModelConfig,
      supportsUpload,
      supportsImageGenerator,
      supportsVideoGenerator,
      supportsDeepResearch,
      showThinkingButton,
      showSearchButton,
      displayModel,
      displayAccount,
      effortInfo,
      handleEffortChange,
      placeholderText,
      messageTokenCount,
      maxInputTokens,
      isTokenLimitExceeded,
      isHistoryMode,
      attachedItems,
      showBrowserWarning,
      isLaunchingBrowser,
      mcpSession,
    };
};

export type ComposerController = ReturnType<typeof useComposerController>;
