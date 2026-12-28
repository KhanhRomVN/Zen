import { buildUserMessage } from '../../services/pipeline/prepare/prompt.service';
import { useQuestionAnswer } from './useQuestionAnswer';
import { useSessionControls } from './useSessionControls';
import {
  handleTurnError,
  persistTurn,
  saveActionConversation,
} from '../../services/pipeline/finalize/turn_persist.service';
import { runStreamTurn } from '../../services/pipeline/stream/stream_turn.service';
import { applyTurnMetadata } from '../../services/pipeline/finalize/turn_result.service';
import {
  applyStreamResult,
  saveAndParseTurn,
} from '../../services/pipeline/finalize/turn_result.service';
import { prepareHistory } from '../../services/pipeline/prepare/chat_request.service';
import { DEFAULT_TOOL_FORMAT } from '@/shared/types/tool-format';
import type { ToolFormat } from '@/shared/types/tool-format';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Message } from '../../types/chat/message.types';
import type { ToolAction } from '../../types/chat/response.types';
import { useSettings } from '../../../../context/SettingsContext';
import { useProject } from '../../../../context/ProjectContext';
import { createFileUploader } from '../../services/file_upload.service';
import { ChatSession } from '../../types/chat/chat.types';
import { useStreamingState } from './useStreamingState';
import { useConversationRefs } from './useConversationRefs';
import { useMessageActionEvents } from '../events/useMessageActionEvents';
import { StreamingService } from '../../services/pipeline/stream/stream_transport.service';
import { attachQuestionAnswers } from '../../blocks/question/question_continuation.service';
import {
  resolveModelAndAccount,
  hasModelOrAccountSwitched,
} from '../../services/pipeline/prepare/chat_request.service';
import { prepareRequestData } from '../../services/pipeline/prepare/chat_request.service';
import { MAX_MOCK_REQUESTS } from '../../constants/chat-retry.constants';
import { decidePostResponse } from '../../services/pipeline/finalize/turn_result.service';

interface ConversationOverrides {
  useSkillEnabled?: boolean;
  toolFormat?: ToolFormat;
  workflowAgentId?: string | null;
}

interface UseChatLLMProps {
  apiUrl: string;
  selectedTab: ChatSession | null;
  conversationOverrides?: ConversationOverrides;
  onToolRequest?: (
    actions: ToolAction[],
    assistantMessage: Message,
    isAutoTrigger?: boolean,
  ) => void;

  onConversationTitleChange?: (title: string) => void;
  onTurnComplete?: () => void;
  onRequestError?: (errorMessage: string) => void;
}

export const useChatLLM = ({
  apiUrl,
  selectedTab,
  conversationOverrides,
  onToolRequest,
  onConversationTitleChange,
  onTurnComplete,
  onRequestError,
}: UseChatLLMProps) => {
  const onRequestErrorRef = useRef(onRequestError);
  onRequestErrorRef.current = onRequestError;
  const conversationOverridesRef = useRef<ConversationOverrides | undefined>(conversationOverrides);
  const prevSelectedTabIdRef = useRef<string | number | undefined>(selectedTab?.sessionId);
  useEffect(() => {
    const currentTabId = selectedTab?.sessionId;
    const tabChanged = currentTabId !== prevSelectedTabIdRef.current;
    prevSelectedTabIdRef.current = currentTabId;

    if (tabChanged) {
      conversationOverridesRef.current = conversationOverrides;
    } else if (conversationOverrides !== undefined) {
      conversationOverridesRef.current = conversationOverrides;
    }
  }, [conversationOverrides, selectedTab?.sessionId]);

  const onTurnCompleteRef = useRef(onTurnComplete);
  useEffect(() => {
    onTurnCompleteRef.current = onTurnComplete;
  }, [onTurnComplete]);

  // Use extracted hooks
  const {
    streamingState,
    dispatchStreaming,
    isProcessingRef,
    setIsProcessingSync,
    setIsContinuingSync,
  } = useStreamingState();

  const {
    messagesRef,
    currentConversationIdRef,
    backendConversationIdRef,
    lastUsedModelRef,
    lastUsedAccountRef,
    abortControllerRef,
    qwenParentIdRef,
    userRequestCountRef,
  } = useConversationRefs();

  // Get context values
  const { aiLanguage, systemPromptMode, promptLengthMode } = useSettings();
  const { treeView, rootPath } = useProject();
  const uploadFiles = useMemo(() => createFileUploader(apiUrl), [apiUrl]);

  // Local state
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string>('');

  // Sync messages to ref
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Sync conversation ID
  useEffect(() => {
    if (
      !currentConversationIdRef.current ||
      currentConversationIdRef.current === currentConversationId
    ) {
      currentConversationIdRef.current = currentConversationId;
    }
  }, [currentConversationId]);

  // Use message action events hook (markActionClicked/Failed/Rejected from host)
  useMessageActionEvents({
    selectedTab,
    messages,
    setMessages,
    currentConversationIdRef,
    backendConversationIdRef,
    saveConversation: saveActionConversation,
  });
  const { resetSession, stopGeneration, setBackendConversationId } = useSessionControls({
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
  });

  /**
   * Send message - main chat logic
   */
  const noTagRetryCountRef = useRef(0);
  const mockRequestCountRef = useRef(0);

  const dsmlConvertFailedRef = useRef(false);

  const sendMessage = useCallback(
    async (
      content: string,
      files?: any[],
      model?: any,
      account?: any,
      skipFirstRequestLogic?: boolean,
      actionIds?: string[],
      uiHidden?: boolean,
      parentMessageId?: string,
      extraOptions?: {
        user_action?: string;
        edit_message_id?: string;
        parent_message_id?: string;
      },
    ) => {
      if (isProcessingRef.current && !skipFirstRequestLogic) {
        return;
      }

      const sessionId = selectedTab?.sessionId || -1;
      const folderPath = selectedTab?.folderPath || null;

      const { history: filteredMessages, trimmed } = prepareHistory(messagesRef.current, {
        skipFirstRequestLogic,
        userAction: extraOptions?.user_action,
        editMessageId: extraOptions?.edit_message_id,
      });
      if (trimmed) {
        messagesRef.current = filteredMessages;
        setMessages(filteredMessages);
      }

      let effectiveChatUuid = currentConversationIdRef.current;
      const isNewSession = !effectiveChatUuid;

      // Guard: tool results must never create new session
      if (skipFirstRequestLogic && isNewSession) {
        console.warn('[Zen] Tool request on new session - aborting');
        return;
      }

      if (isNewSession) {
        effectiveChatUuid = crypto.randomUUID?.() || Date.now().toString();
        currentConversationIdRef.current = effectiveChatUuid;
        setCurrentConversationId(effectiveChatUuid);
        backendConversationIdRef.current = '';

        if (model) lastUsedModelRef.current = model;
        if (account) lastUsedAccountRef.current = account;
      }

      if (StreamingService.isMockActive()) {
        if (isNewSession) mockRequestCountRef.current = 0;
        mockRequestCountRef.current += 1;
        if (mockRequestCountRef.current > MAX_MOCK_REQUESTS) {
          console.warn(
            `[Chat] mock: blocked request #${mockRequestCountRef.current} (limit ${MAX_MOCK_REQUESTS}) to avoid loop while mock-response.txt has value`,
          );
          mockRequestCountRef.current = 0;
          onTurnCompleteRef.current?.();
          return;
        }
      }

      const isReq1 = filteredMessages.length === 0 && !skipFirstRequestLogic;

      // Increment user request counter
      if (!skipFirstRequestLogic) {
        userRequestCountRef.current += 1;
      }

      // Build prompt using PromptBuilder

      const effectiveToolFormat =
        conversationOverridesRef.current?.toolFormat ?? DEFAULT_TOOL_FORMAT;
      const effectiveWorkflowAgentId = conversationOverridesRef.current?.workflowAgentId ?? null;
      const userMessage = await buildUserMessage({
        content,
        files,
        isReq1,
        skipFirstRequestLogic,
        actionIds,
        uiHidden,
        folderPath,
        providerId: model?.providerId ?? lastUsedModelRef.current?.providerId,
        toolFormat: effectiveToolFormat,
        workflowAgentId: effectiveWorkflowAgentId,
        aiLanguage,
        treeView,
        systemPromptMode,
        promptLengthMode,
        backendConversationId: backendConversationIdRef.current,
      });

      const updatedMessages = [...filteredMessages, userMessage];

      attachQuestionAnswers(updatedMessages, content, effectiveToolFormat);

      setMessages(updatedMessages);
      setIsProcessingSync(true);

      // When promptLengthMode is "none", system prompt is not sent so
      // skill is effectively disabled regardless of toggles.
      const effectiveConversationOverrides: typeof conversationOverridesRef.current =
        promptLengthMode === 'none'
          ? {
              useSkillEnabled: false,
              toolFormat: conversationOverridesRef.current?.toolFormat,
            }
          : conversationOverridesRef.current;

      // Save conversation immediately when sending request (user message only)
      persistTurn({
        sessionId,
        folderPath,
        messages: updatedMessages,
        conversationId: effectiveChatUuid,
        tab: selectedTab,
        backendConversationId: backendConversationIdRef.current || undefined,
        overrides: effectiveConversationOverrides,
      });

      // Resolve model and account
      const oldModel = lastUsedModelRef.current;
      const oldAccount = lastUsedAccountRef.current;
      const { finalModel, finalAccount } = resolveModelAndAccount({
        model,
        account,
        lastModel: oldModel,
        lastAccount: oldAccount,
        history: filteredMessages,
      });

      if (finalModel) lastUsedModelRef.current = finalModel;
      if (finalAccount) lastUsedAccountRef.current = finalAccount;

      if (
        hasModelOrAccountSwitched({
          skipFirstRequestLogic,
          oldModel,
          finalModel,
          oldAccount,
          finalAccount,
        })
      ) {
        console.warn(`[Zen] Model/account switched — resetting backend conversationId`);
        backendConversationIdRef.current = '';
        qwenParentIdRef.current = undefined;
        try {
          sessionStorage.removeItem(`zen-backend-conv:${effectiveChatUuid}`);
        } catch {}
      }

      try {
        let {
          refFileIds: ref_file_ids,
          payloadMessages,
          conversationId: convIdToSend,
        } = await prepareRequestData({
          providerId: finalModel?.providerId,
          files,
          account: finalAccount,
          uploadFiles,
          messages: updatedMessages,
          chatUuid: effectiveChatUuid,
          backendConversationIdRef,
        });

        // Effective parent message ID
        const effectiveParentMessageId = qwenParentIdRef.current ?? parentMessageId;

        // Setup abort controller
        const abortController = new AbortController();
        abortControllerRef.current = abortController;
        dispatchStreaming({ type: 'SET_STREAMING', payload: true });

        // Save raw request
        updatedMessages[updatedMessages.length - 1].rawRequest = userMessage.content;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === userMessage.id ? { ...m, rawRequest: userMessage.content } : m,
          ),
        );

        const { streamResult, assistantMessageId, mcpResultsRef, claudeParsedContentRef } =
          await runStreamTurn({
            userMessage,
            skipFirstRequestLogic,
            extraOptions,
            effectiveParentMessageId,
            apiUrl,
            finalModel,
            finalAccount,
            payloadMessages,
            convIdToSend,
            refFileIds: ref_file_ids,
            abortController,
            qwenParentIdRef,
            lastUsedModelRef,
            lastUsedAccountRef,
            conversationOverridesRef,
            dsmlConvertFailedRef,
            setMessages,
            setIsContinuingSync,
          });

        const { message: assistantMessage, backendConversationId } = streamResult;

        applyStreamResult({
          assistantMessage,
          assistantMessageId,
          mcpToolCalls: mcpResultsRef.value,
          parsedContent: claudeParsedContentRef.value,
          backendConversationId,
          chatUuid: effectiveChatUuid,
          backendConversationIdRef,
        });

        applyTurnMetadata(
          updatedMessages[updatedMessages.length - 1],
          assistantMessage,
          finalModel,
          finalAccount,
        );

        // Final state update
        messagesRef.current = [...updatedMessages, assistantMessage];
        setMessages(messagesRef.current);
        setIsProcessingSync(false);
        dispatchStreaming({ type: 'RESET_STREAMING' });
        abortControllerRef.current = null;

        // ─────────────────────────────────────────────────────────────────
        const turn = {
          sessionId,
          folderPath,
          messages: [...updatedMessages, assistantMessage],
          conversationId: effectiveChatUuid,
          tab: selectedTab,
          backendConversationId: backendConversationId || backendConversationIdRef.current,
          overrides: effectiveConversationOverrides,
        };

        const { parsed, hasParsingError } = saveAndParseTurn({
          turn,
          assistantMessage,
          toolFormat: conversationOverridesRef.current?.toolFormat,
          backendConversationId,
          backendConversationIdRef,
          setMessages,
          onConversationTitleChange,
        });

        const next = decidePostResponse({
          parsed,
          hasParsingError,
          dsmlConvertFailed: dsmlConvertFailedRef.current,
          noTagRetryCount: noTagRetryCountRef.current,
          hasToolHandler: !!onToolRequest,
        });
        if (next.consumedDsmlFlag) dsmlConvertFailedRef.current = false;
        noTagRetryCountRef.current = next.noTagRetryCount;

        if (next.type === 'retry') {
          if (!skipFirstRequestLogic) userRequestCountRef.current -= 1;

          const messagesBeforeRetry = updatedMessages.slice(0, -1);
          messagesRef.current = messagesBeforeRetry;
          setMessages(messagesBeforeRetry);
          return sendMessage(
            content,
            files,
            finalModel,
            finalAccount,
            skipFirstRequestLogic,
            actionIds,
            uiHidden,
            parentMessageId,
            extraOptions,
          );
        }

        if (next.type === 'tools') {
          onToolRequest?.(next.actions, assistantMessage, true);
        } else {
          onTurnCompleteRef.current?.();
        }

        if (hasParsingError) {
          console.warn(`[Zen][sendMessage] Parsing error occurred but turn complete notified`);
        }
      } catch (error) {
        dispatchStreaming({ type: 'RESET_STREAMING' });
        abortControllerRef.current = null;
        noTagRetryCountRef.current = 0;
        handleTurnError(error, {
          sessionId,
          folderPath,
          chatUuid: effectiveChatUuid,
          tab: selectedTab,
          messagesRef,
          backendConversationIdRef,
          conversationOverridesRef,
          onRequestErrorRef,
          setMessages,
          setIsProcessingSync,
        });
      }
    },
    [
      apiUrl,
      selectedTab,
      aiLanguage,
      treeView,
      uploadFiles,
      setIsProcessingSync,
      setIsContinuingSync,
      dispatchStreaming,
      systemPromptMode,
      promptLengthMode,
      onToolRequest,
      onConversationTitleChange,
    ],
  );

  const handleSelectOption = useQuestionAnswer({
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
  });

  // Memoize return value
  const returnValue = useMemo(
    () => ({
      messages,
      setMessages,
      messagesRef,
      isProcessing: streamingState.isProcessing,
      setIsProcessing: setIsProcessingSync,
      isStreaming: streamingState.isStreaming,
      isContinuing: streamingState.isContinuing,
      currentConversationId,
      setCurrentConversationId,
      currentConversationIdRef,
      sendMessage,
      stopGeneration,
      resetSession,
      setBackendConversationId,
      handleSelectOption,
    }),
    [
      messages,
      streamingState,
      currentConversationId,
      sendMessage,
      stopGeneration,
      resetSession,
      setIsProcessingSync,
      handleSelectOption,
    ],
  );

  return returnValue;
};
