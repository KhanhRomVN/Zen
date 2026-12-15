import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Message, QuestionAnswer } from '../../types/message.types';
import { ToolAction, parseAIResponse } from '../../processing/parsers/response/response.parser';
import {
  saveConversation,
  calculateTokens,
  deleteConversation,
} from '../../services/conversation.service';
import { useSettings } from '../../../../context/SettingsContext';
import { useProject } from '../../../../context/ProjectContext';
import { extensionService } from '@/shared/platform/extension.service';
import { useFileUpload } from '../workspace/useFileUpload';
import { ChatSession } from '../../types/chat.types';
import { useStreamingState } from './useStreamingState';
import { useConversationRefs } from './useConversationRefs';
import { useMessageActionEvents } from '../events/useMessageActionEvents';
import { PromptBuilder } from '../../services/prompt_builder.service';
import { getMcpProjectId } from '../../mcp/project-id';
import { useWorkflowStore } from '../../stores/workflow.store';

import { StreamingService } from '../../services/streaming.service';
import { cleanClaudeSandboxTools } from '../../processing/normalizers/claude-sandbox-tool.normalizer';
import {
  formatToolCalls,
  hasDeepseekDSML,
  processDeepseekContent,
} from '../../processing/transformers/deepseek-dsml.transformer';

import { TOOL_ACTION_TYPES } from '../../constants/chat.constants';
import {
  parseQuestionAnswerTag,
  formatQuestionAnswerPrompt,
} from '../../utils/question-answer.util';
import { buildParseDebugInfo } from '../../services/response_processing.service';
import { indexToolActions } from '../../services/tool_action.service';
import { MAX_MOCK_REQUESTS, MAX_NO_TAG_RETRY } from '../../services/chat_retry.policy';
import { TOOL_REGISTRY } from '@/features/chat/tools/tool.registry';

export { parseQuestionAnswerTag };

interface ConversationOverrides {
  useSkillEnabled?: boolean;
  toolFormat?: 'xml' | 'json';
  workflowAgentId?: string | null;
}

interface UseChatLLMProps {
  apiUrl: string;
  selectedTab: ChatSession | null;
  conversationOverrides?: ConversationOverrides;
  onConversationIdChange?: (id: string) => void;
  onToolRequest?: (
    actions: ToolAction[],
    assistantMessage: Message,
    isAutoTrigger?: boolean,
    actionType?: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
  ) => void;
  onMalformedTool?: (
    actionId: string,
    toolName: string,
    errorMessage: string,
    errorCode: string,
  ) => void;
  /** Callback khi AI trả về <conversation_title> — cập nhật header ngay lập tức */
  onConversationTitleChange?: (title: string) => void;
  /**
   * Callback thông báo toàn bộ lượt trả lời đã kết thúc (markdown-only xong,
   * hoặc chuỗi tool execution dừng hẳn).
   */
  onTurnComplete?: () => void;
  onRequestError?: (errorMessage: string) => void;
}

export const useChatLLM = ({
  apiUrl,
  selectedTab,
  conversationOverrides,

  onConversationIdChange,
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
      // New conversation loaded — always sync (even if undefined = no overrides)
      conversationOverridesRef.current = conversationOverrides;
    } else if (conversationOverrides !== undefined) {
      // Same conversation — only update if new value is not undefined,
      // so clearing initialMessageData doesn't wipe out captured overrides.
      conversationOverridesRef.current = conversationOverrides;
    }
  }, [conversationOverrides, selectedTab?.sessionId]);
  // Ref giữ onTurnComplete luôn mới nhất (tránh stale closure trong sendMessage async)
  const onTurnCompleteRef = useRef(onTurnComplete);
  useEffect(() => {
    onTurnCompleteRef.current = onTurnComplete;
  }, [onTurnComplete]);

  const lastStreamEndRef = useRef(0);

  // Use extracted hooks
  const {
    streamingState,
    dispatchStreaming,
    isProcessingRef,
    isContinuingRef,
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
    renderCountRef,
    prevDepsRef,
  } = useConversationRefs();

  // Track render performance
  const renderStartTime = performance.now();
  renderCountRef.current++;

  // Get context values
  const { aiLanguage, systemPromptMode, promptLengthMode, useSkillEnabled } = useSettings();
  const { treeView, rootPath } = useProject();
  const { uploadFiles } = useFileUpload(apiUrl);

  // Local state
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string>('');
  const [conversationToolOverrides, setConversationToolOverrides] = useState<
    Record<string, 'auto'>
  >({});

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
    onConversationIdChange?.(currentConversationId);
  }, [currentConversationId, onConversationIdChange]);

  // Use message action events hook (markActionClicked/Failed/Rejected from host)
  useMessageActionEvents({
    selectedTab,
    messages,
    setMessages,
    currentConversationIdRef,
    backendConversationIdRef,
    saveConversation: async (
      sessionId,
      folderPath,
      msgs,
      convId,
      session,
      skipTs,
      _uiHidden,
      backendId,
    ) => {
      await saveConversation(
        sessionId,
        folderPath,
        msgs,
        convId,
        session,
        skipTs,
        undefined,
        backendId,
      );
    },
  });
  /**
   * Reset all session state
   */
  const resetSession = useCallback(() => {
    currentConversationIdRef.current = '';
    backendConversationIdRef.current = '';
    messagesRef.current = [];
    lastUsedModelRef.current = null;
    lastUsedAccountRef.current = null;
    qwenParentIdRef.current = undefined;
    userRequestCountRef.current = 0;
    setCurrentConversationId('');
    setMessages([]);
    setIsProcessingSync(false);
    dispatchStreaming({ type: 'STOP_ALL' });
    setConversationToolOverrides({});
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
    if (isProcessingRef.current && messagesRef.current.length <= 2) {
      const chatId = currentConversationIdRef.current;
      if (chatId) {
        deleteConversation(chatId);
        setCurrentConversationId('');
        setMessages([]);
        userRequestCountRef.current = 0;
      }
    }

    dispatchStreaming({ type: 'STOP_ALL' });

    extensionService.postMessage({
      command: 'stopCommand',
      actionId: 'all',
      kill: true,
    });
  }, [dispatchStreaming]);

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

      // Filter cancelled messages
      const currentMessages = messagesRef.current;
      let filteredMessages = currentMessages.filter((m) => !m.isCancelled);

      // For Qwen edit/regenerate: trim UI messages so only history up to (and including)
      // the edited user message is kept. Qwen handles server-side deletion of children.
      if (extraOptions?.user_action === 'edit' && extraOptions.edit_message_id) {
        const editFid = extraOptions.edit_message_id;
        const editIdx = filteredMessages.findIndex(
          (m) => m.role === 'user' && m.providerFid === editFid,
        );

        if (editIdx !== -1) {
          filteredMessages = filteredMessages.slice(0, editIdx + 1);
          messagesRef.current = filteredMessages;
          setMessages(filteredMessages);
        }
      }

      // Check if last message pair is complete; clean up incomplete pairs before sending
      const isEditFlow = extraOptions?.user_action === 'edit';
      if (!skipFirstRequestLogic && !isEditFlow && filteredMessages.length > 0) {
        const lastMsg = filteredMessages[filteredMessages.length - 1];

        if (lastMsg.role === 'user') {
          // Last message is a user request without assistant response → remove it
          filteredMessages = filteredMessages.slice(0, -1);
          messagesRef.current = filteredMessages;
          setMessages(filteredMessages);
        } else if (lastMsg.role === 'assistant' && lastMsg.isError) {
          // Last message is an error assistant → remove both the error + preceding user request
          filteredMessages = filteredMessages.slice(0, -2);
          messagesRef.current = filteredMessages;
          setMessages(filteredMessages);
        }
        // If last message is assistant (success) → pair is complete, proceed normally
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
        setConversationToolOverrides({});
      }

      if (StreamingService.isMockActive()) {
        if (isNewSession) mockRequestCountRef.current = 0;
        mockRequestCountRef.current += 1;
        if (mockRequestCountRef.current > MAX_MOCK_REQUESTS) {
          console.warn(
            `[DEBUG][Mock] Blocked request #${mockRequestCountRef.current} (limit ${MAX_MOCK_REQUESTS}) to avoid loop while mock-response.txt has value`,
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

      // Per-conversation overrides take priority over global settings
      const effectiveUseSkill =
        conversationOverridesRef.current?.useSkillEnabled !== undefined
          ? conversationOverridesRef.current.useSkillEnabled
          : useSkillEnabled;
      const effectiveToolFormat = conversationOverridesRef.current?.toolFormat ?? 'xml';
      const effectiveWorkflowAgentId = conversationOverridesRef.current?.workflowAgentId ?? null;
      const workflowStore = useWorkflowStore.getState();
      if (effectiveWorkflowAgentId === 'orchestrator') {
        workflowStore.setOrchestratorStyleCode(systemPromptMode);
      }
      const effectiveStyleCode =
        effectiveWorkflowAgentId && effectiveWorkflowAgentId !== 'orchestrator'
          ? (workflowStore.orchestratorStyleCode ?? systemPromptMode)
          : systemPromptMode;

      const builtPayload = await PromptBuilder.buildPrompt({
        content,
        isReq1,
        skipFirstRequestLogic: skipFirstRequestLogic || false,
        aiLanguage,
        treeView,
        files,
        userRequestCount: userRequestCountRef.current,
        systemPromptMode: effectiveStyleCode,
        promptLengthMode,
        useSkillEnabled: effectiveUseSkill,
        providerId: model?.providerId ?? lastUsedModelRef.current?.providerId,
        toolFormat: effectiveToolFormat,
        workflowAgentId: conversationOverridesRef.current?.workflowAgentId ?? null,
        projectId: folderPath ? getMcpProjectId(folderPath) : undefined,
      });

      const promptPayload = builtPayload;

      const userMessage: Message = {
        id: `msg-${Date.now()}-${skipFirstRequestLogic ? 'tool' : 'user'}`,
        role: 'user',
        content: promptPayload,
        timestamp: Date.now(),
        token_usage: calculateTokens(promptPayload),
        actionIds: actionIds,
        uiHidden: uiHidden,
        conversationId: backendConversationIdRef.current || undefined,
        // Store uploaded files and attached items with the message
        uploadedFiles: files
          ?.filter((f: any) => f.type?.startsWith('image/') || f.file_id)
          .map((f: any) => ({
            id: f.id,
            name: f.name,
            size: f.size,
            type: f.type,
            content: f.content,
            file_id: f.file_id,
          })),
        attachedItems: files
          ?.filter(
            (f: any) => f.type === 'file' || f.type === 'external' || f.type === 'text-snippet',
          )
          .map((f: any) => ({
            id: f.id,
            path: f.path,
            type: f.type,
            content: f.content,
            lineCount: f.lineCount,
          })),
      };

      const updatedMessages = [...filteredMessages, userMessage];

      // Parse question answers
      // ASSUMED: request tự gửi sau khi trả lời question dùng dạng `[question: ".."] Answer: {json}` nên đọc thêm dạng này để message gắn đúng questionAnswers
      const parsedAnswers =
        parseQuestionAnswerTag(content) ??
        (() => {
          const line = content
            .split('\n')
            .find((l) => l.startsWith('[question: ') && l.includes('] Answer: '));
          if (!line) return null;
          try {
            const payload = JSON.parse(
              line.slice(line.indexOf('] Answer: ') + '] Answer: '.length),
            );
            return payload?.allAnswered &&
              payload.answers &&
              Object.keys(payload.answers).length > 0
              ? payload.answers
              : null;
          } catch {
            return null;
          }
        })();
      if (parsedAnswers) {
        for (let i = updatedMessages.length - 2; i >= 0; i--) {
          const msg = updatedMessages[i];
          if (msg.role === 'assistant') {
            const parsed = parseAIResponse(msg.content, effectiveToolFormat);
            if (
              parsed.question &&
              parsed.question.type === 'question' &&
              'questions' in parsed.question &&
              parsed.question.questions &&
              parsed.question.questions.length > 0
            ) {
              updatedMessages[i] = {
                ...msg,
                questionAnswers: parsedAnswers,
              };
              break;
            }
          }
        }
      }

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
      saveConversation(
        sessionId,
        folderPath,
        updatedMessages,
        effectiveChatUuid,
        selectedTab || undefined,
        false,
        undefined,
        backendConversationIdRef.current || undefined,
        undefined,
        undefined,
        undefined,
        false,
        effectiveConversationOverrides,
      );

      // Resolve model and account
      const oldModel = lastUsedModelRef.current;
      const oldAccount = lastUsedAccountRef.current;
      let finalModel = model || oldModel;
      let finalAccount = account || oldAccount;

      // History fallback for truly fresh session
      if (!finalModel && !oldModel) {
        const lastMetadataMsg = [...filteredMessages]
          .reverse()
          .find((m) => m.role === 'assistant' && m.providerId && m.modelId);
        if (lastMetadataMsg) {
          finalModel = {
            id: lastMetadataMsg.modelId!,
            providerId: lastMetadataMsg.providerId!,
          };
        }
      }

      if (!finalAccount && !oldAccount) {
        const lastMetadataMsg = [...filteredMessages]
          .reverse()
          .find((m) => m.role === 'assistant' && m.accountId);
        if (lastMetadataMsg?.accountId) {
          finalAccount = { id: lastMetadataMsg.accountId };
        }
      }

      if (finalModel) lastUsedModelRef.current = finalModel;
      if (finalAccount) lastUsedAccountRef.current = finalAccount;

      // Model/account switch detection
      const modelSwitched =
        !skipFirstRequestLogic &&
        oldModel &&
        finalModel &&
        (oldModel.id !== finalModel.id || oldModel.providerId !== finalModel.providerId);
      const accountSwitched =
        !skipFirstRequestLogic && oldAccount && finalAccount && oldAccount.id !== finalAccount.id;

      if (modelSwitched || accountSwitched) {
        console.warn(`[Zen] Model/account switched — resetting backend conversationId`);
        backendConversationIdRef.current = '';
        qwenParentIdRef.current = undefined;
        try {
          sessionStorage.removeItem(`zen-backend-conv:${effectiveChatUuid}`);
        } catch {}
      }

      try {
        // Upload local files
        const ref_file_ids: Array<{
          file_id: string;
          conversation_id?: string;
          url: string;
          type?: string;
          name?: string;
          file_type?: string;
        }> = [];
        const localFiles = files
          ? files.filter(
              (f: any) =>
                !f.id?.startsWith('attached-') &&
                !f.id?.startsWith('skill-') &&
                !f.id?.startsWith('terminal-') &&
                !f.id?.startsWith('snippet-') && // 🚀 FIX: Don't upload text snippets
                !f.id?.startsWith('external-'), // 🚀 FIX: Don't upload external files
            )
          : [];

        if (localFiles.length > 0) {
          if (!finalAccount?.id) {
            console.error(
              `[Zen] No active account selected for file upload | finalAccount=${JSON.stringify(finalAccount)}`,
            );
            throw new Error('No active account selected for file upload');
          }

          try {
            const uploadedObjects = await uploadFiles(localFiles, finalAccount.id, undefined);
            ref_file_ids.push(...uploadedObjects);
          } catch (uploadErr) {
            console.error(`[Zen] Upload failed with error:`, uploadErr);
            console.error(
              `[Zen] Upload error stack:`,
              uploadErr instanceof Error ? uploadErr.stack : 'No stack',
            );
            throw uploadErr;
          }
        }

        // Prepare messages for API
        let payloadMessages = updatedMessages
          .filter((m) => !m.isError)
          .map((m) => ({
            role: m.role,
            content: m.content,
          }));

        // Effective parent message ID
        const effectiveParentMessageId = qwenParentIdRef.current ?? parentMessageId;

        // Conversation ID to send
        const convIdToSend =
          backendConversationIdRef.current ||
          (effectiveChatUuid
            ? sessionStorage.getItem(`zen-backend-conv:${effectiveChatUuid}`) || undefined
            : undefined);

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

        // For Qwen regenerate support: save the fid and parentId used for this message
        // so that handleRegenerateRequest can pass them back as edit_message_id / parent_message_id.
        const isQwenProvider = (finalModel?.providerId ?? '').toLowerCase() === 'qwen';
        // Pre-generate fid for Qwen messages (both normal chat and edit).
        // This fid is passed to the provider so the server stores the exact same UUID,
        // allowing us to reference it later for regenerate/edit.
        const qwenMessageFid =
          isQwenProvider && !skipFirstRequestLogic ? crypto.randomUUID() : undefined;

        if (qwenMessageFid) {
          userMessage.providerFid = qwenMessageFid;
          userMessage.providerParentId = effectiveParentMessageId ?? undefined;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === userMessage.id
                ? {
                    ...m,
                    providerFid: qwenMessageFid,
                    providerParentId: effectiveParentMessageId ?? undefined,
                  }
                : m,
            ),
          );
        }

        // Create placeholder assistant message
        const assistantMessageId = `msg-${Date.now()}-assistant`;
        const placeholderAssistant: Message = {
          id: assistantMessageId,
          role: 'assistant',
          content: '',
          timestamp: Date.now(),
        };

        // Add placeholder to messages
        setMessages((prev) => [...prev, placeholderAssistant]);

        // Ref để bridge finalContent từ onContent callback sang sau khi streamChat return
        // (assistantMessage chưa tồn tại khi callback được định nghĩa)
        const claudeParsedContentRef = { value: '' };
        const mcpResultsRef: { value: NonNullable<Message['mcpToolCalls']> } = { value: [] };
        const streamResult = await StreamingService.streamChat(
          {
            apiUrl,
            model: finalModel,
            account: finalAccount,
            messages: payloadMessages,
            conversationId: convIdToSend,
            parentMessageId: effectiveParentMessageId,
            refFileIds: ref_file_ids,
            abortController: abortController,
            // Pass the pre-generated fid so the provider stores the exact UUID we saved.
            // For edit flow: editMessageId is the fid to overwrite (same value as messageFid).
            // For chat flow: messageFid ensures the stored fid matches what Qwen server uses.
            ...(qwenMessageFid ? { messageFid: qwenMessageFid } : {}),
            ...(extraOptions?.user_action ? { userAction: extraOptions.user_action } : {}),
            ...(extraOptions?.edit_message_id
              ? { editMessageId: extraOptions.edit_message_id }
              : {}),
          },
          {
            onMetadata: (meta) => {
              // Update qwen parent ID
              if (meta.parent_id) {
                qwenParentIdRef.current = meta.parent_id;
              }

              const toolEvent = (meta as any).mcp_tool_event;
              if (toolEvent) {
                const calls: any[] = [...mcpResultsRef.value];
                const index = calls.findIndex((c) => c.call_id === toolEvent.call_id);
                const record = {
                  ...calls[index],
                  call_id: toolEvent.call_id,
                  name: toolEvent.name,
                  ...(toolEvent.phase === 'call'
                    ? { arguments: toolEvent.arguments ?? {} }
                    : { output: toolEvent.output ?? '', is_error: !!toolEvent.is_error }),
                };
                if (index === -1) calls.push(record);
                else calls[index] = record;
                mcpResultsRef.value = calls;

                if (toolEvent.phase === 'result') {
                  const actionIndex = index === -1 ? calls.length - 1 : index;
                  const actionId = `${assistantMessageId}-action-${actionIndex}`;
                  window.postMessage(
                    {
                      command: 'setToolOutput',
                      actionId,
                      output: record.output,
                      isError: record.is_error,
                    },
                    '*',
                  );
                  window.postMessage(
                    {
                      command: record.is_error ? 'markActionFailed' : 'markActionClicked',
                      actionId,
                    },
                    '*',
                  );
                }

                const liveContent = formatToolCalls(
                  calls.map((c) => ({ tool: c.name, params: c.arguments ?? {} })),
                  conversationOverridesRef.current?.toolFormat ?? 'xml',
                );
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMessageId
                      ? {
                          ...m,
                          providerId: finalModel?.providerId,
                          content: liveContent,
                          mcpToolCalls: calls,
                        }
                      : m,
                  ),
                );
              }

              if (Array.isArray((meta as any).mcp_tool_calls)) {
                mcpResultsRef.value = (meta as any).mcp_tool_calls;
              }

              // Update last used model/account
              if (meta.providerId || meta.modelId) {
                const serverModelId = meta.modelId || lastUsedModelRef.current?.id;
                const serverProviderId = meta.providerId || lastUsedModelRef.current?.providerId;
                const sentModelId = finalModel?.id;
                const sentProviderId = finalModel?.providerId;

                if (
                  !lastUsedModelRef.current ||
                  (serverModelId === sentModelId && serverProviderId === sentProviderId)
                ) {
                  lastUsedModelRef.current = {
                    id: serverModelId,
                    providerId: serverProviderId,
                  };
                }
              }

              if (meta.accountId) {
                lastUsedAccountRef.current = { id: meta.accountId };
              }
            },
            onContinuing: (isContinuing) => {
              setIsContinuingSync(isContinuing);
            },

            onFirstContent: () => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMessageId ? { ...m, hasReceivedContent: true } : m,
                ),
              );
            },

            onContent: (content) => {
              // Anti-injection provider → strip conversation_title + parse tool markers.
              // Path mapping luôn bật vì claude.ai web dùng sandbox path
              // /home/claude/work/... cần convert về workspace.
              let finalContent = content;
              if ((finalModel?.providerId ?? '').toLowerCase() === 'claude') {
                finalContent = cleanClaudeSandboxTools(content);
              } else if ((finalModel?.providerId ?? '').toLowerCase() === 'deepseek') {
                const dsmlDetected = hasDeepseekDSML(content);
                // Debug log - có thể xóa sau khi fix
                console.warn(
                  '[DEBUG][DeepseekRaw] dsmlDetected:',
                  dsmlDetected,
                  'length:',
                  content.length,
                );
                console.warn('[DEBUG][DeepseekRaw] raw content:\n' + content);

                const processed = processDeepseekContent(
                  content,
                  conversationOverridesRef.current?.toolFormat ?? 'xml',
                );
                if (processed.convertedToolCount > 0) {
                  finalContent = processed.content;
                }
                dsmlConvertFailedRef.current = dsmlDetected && hasDeepseekDSML(processed.content);
              }

              if (mcpResultsRef.value.length > 0) {
                const calls = mcpResultsRef.value.map((c: any) => ({
                  tool: c.name,
                  params: c.arguments ?? {},
                }));
                const toolFormat = conversationOverridesRef.current?.toolFormat ?? 'xml';
                finalContent = `${formatToolCalls(calls, toolFormat)}\n\n${finalContent}`;
              }

              // Lưu vào ref để apply vào assistantMessage sau khi streamChat return
              claudeParsedContentRef.value = finalContent;

              // Update UI with parsed content (called ONCE at the end with full content)
              setMessages((prev) => {
                const targetIndex = prev.findIndex((m) => m.id === assistantMessageId);
                if (targetIndex === -1) return prev;

                const currentMessage = prev[targetIndex];

                // Replace content and clear thinking
                const updatedMessage = {
                  ...currentMessage,
                  content: finalContent, // Replace with full parsed content
                  thinking: undefined, // Clear thinking field after parsing
                };
                const newArray = prev.slice();
                newArray[targetIndex] = updatedMessage;
                return newArray;
              });
            },
          },
        );

        const { message: assistantMessage, backendConversationId } = streamResult;

        lastStreamEndRef.current = Date.now();
        // Merge the final message from StreamingService with our tracked message
        assistantMessage.id = assistantMessageId;
        if (mcpResultsRef.value.length > 0) assistantMessage.mcpToolCalls = mcpResultsRef.value;

        // Apply parsed content (claude provider: strip markers + convert tools)
        if (claudeParsedContentRef.value) {
          assistantMessage.content = claudeParsedContentRef.value;
          // rawResponse được dùng bởi parseAIResponse — cần sync lại
          assistantMessage.rawResponse = assistantMessage.thinking
            ? `${assistantMessage.thinking}\n\n${claudeParsedContentRef.value}`
            : claudeParsedContentRef.value;
        }

        // Store backend conversation ID
        if (backendConversationId) {
          backendConversationIdRef.current = backendConversationId;
          try {
            sessionStorage.setItem(`zen-backend-conv:${effectiveChatUuid}`, backendConversationId);
          } catch {}
        }

        // Log messages
        try {
          const userMsgToLog = updatedMessages[updatedMessages.length - 1];
          const finalConversationId = backendConversationId || backendConversationIdRef.current;

          userMsgToLog.providerId = assistantMessage.providerId || finalModel?.providerId;
          userMsgToLog.modelId = assistantMessage.modelId || finalModel?.id;
          userMsgToLog.accountId = assistantMessage.accountId || finalAccount?.id;
          if (assistantMessage.websiteUrl) userMsgToLog.websiteUrl = assistantMessage.websiteUrl;
          if (assistantMessage.email) userMsgToLog.email = assistantMessage.email;

          assistantMessage.providerId = userMsgToLog.providerId;

          assistantMessage.modelId = userMsgToLog.modelId;
          assistantMessage.accountId = userMsgToLog.accountId;
          if (userMsgToLog.websiteUrl) assistantMessage.websiteUrl = userMsgToLog.websiteUrl;
          if (userMsgToLog.email) assistantMessage.email = userMsgToLog.email;
        } catch (logErr) {}

        // Final state update
        messagesRef.current = [...updatedMessages, assistantMessage];
        setMessages(messagesRef.current);
        setIsProcessingSync(false);
        dispatchStreaming({ type: 'RESET_STREAMING' });
        abortControllerRef.current = null;

        // ─────────────────────────────────────────────────────────────────
        saveConversation(
          sessionId,
          folderPath,
          [...updatedMessages, assistantMessage],
          effectiveChatUuid,
          selectedTab || undefined,
          false,
          undefined,
          backendConversationId || backendConversationIdRef.current,
          undefined,
          undefined,
          undefined,
          false, // skipSave = false → always save response immediately
          effectiveConversationOverrides,
        );

        // Parse response to extract tool sequence with error handling
        const { parseAIResponse } =
          await import('../../processing/parsers/response/response.parser');
        let toolSequence = '';
        let parsed: any = null;
        let hasParsingError = false;

        try {
          // 🔧 FIX: Parse rawResponse (includes thinking) instead of content
          const contentToParse = assistantMessage.rawResponse || assistantMessage.content;
          const currentToolFormat = conversationOverridesRef.current?.toolFormat ?? 'xml';

          parsed = parseAIResponse(contentToParse, currentToolFormat);
          toolSequence = parsed.contentBlocks
            .map((block: any, idx: number) => {
              if (block.type === 'tool') {
                return `[${idx + 1}]. ${block.action.type}`;
              } else if (block.type === 'thinking') {
                return `[${idx + 1}]. thinking`;
              } else if (block.type === 'markdown') {
                return `[${idx + 1}]. markdown`;
              } else if (block.type === 'code') {
                return `[${idx + 1}]. code`;
              } else if (block.type === 'question') {
                return `[${idx + 1}]. question`;
              }
              return null;
            })
            .filter(Boolean)
            .join(' ');

          // Attach parsed data to assistantMessage
          assistantMessage.parsed = parsed;

          assistantMessage.parseDebugInfo = buildParseDebugInfo(parsed);

          // Update React state with the parsed data and debug info
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    parsed: assistantMessage.parsed,
                    parseDebugInfo: assistantMessage.parseDebugInfo,
                  }
                : m,
            ),
          );
        } catch (parseError) {
          hasParsingError = true;
          const errorDetails =
            parseError instanceof Error ? parseError.message : 'Unknown parsing error';

          // Create error message with details
          const errorContent = `Error: Failed to parse response\n\nDetails: ${errorDetails}\n\n**Note:** The response was received but could not be displayed due to malformed content. This usually happens when tool calls are missing closing tags.\n\nYou can try:\n- Regenerating the response\n- Asking the assistant to fix the issue`;

          // Update the assistant message to error state
          assistantMessage.content = errorContent;
          assistantMessage.isError = true;

          // 📊 Create parseDebugInfo for parse errors
          assistantMessage.parseDebugInfo = {
            totalActions: 0,
            successfulActions: 0,
            failedActions: 0,
            actions: [],
            parseError: {
              message: errorDetails,
              rawContent: assistantMessage.content?.substring(0, 500) || '(empty)',
            },
          };

          // Update messages array with error state
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    content: errorContent,
                    isError: true,
                    parseDebugInfo: assistantMessage.parseDebugInfo,
                  }
                : m,
            ),
          );
        }

        const conversationTitleBlock = parsed?.contentBlocks?.find(
          (b: any) => b.type === TOOL_REGISTRY.conversationTitle.id,
        );
        const conversationTitle = conversationTitleBlock?.content;

        // Cập nhật header title ngay lập tức khi AI trả về <conversation_title>
        if (conversationTitle && onConversationTitleChange) {
          onConversationTitleChange(conversationTitle);
        }

        // ─────────────────────────────────────────────────────────────────

        saveConversation(
          sessionId,
          folderPath,
          [...updatedMessages, assistantMessage],
          effectiveChatUuid,
          selectedTab || undefined,
          false,
          conversationTitle,
          backendConversationId || backendConversationIdRef.current,
          undefined,
          undefined,
          undefined,
          false, // skipSave = false → update with parsed data (or error state)
          effectiveConversationOverrides,
        );

        // 🚨 DETECT ONLY-THINKING RESPONSE
        // If response has ONLY <thinking> block with no other content or actions,
        // automatically send a follow-up request with reminder
        if (!hasParsingError && parsed && parsed.onlyThinkingDetected) {
          console.warn(
            '[Zen][sendMessage] ⚠️ Only-thinking response detected - sending auto-retry with reminder',
          );

          // Don't trigger tool requests for only-thinking responses
          onTurnCompleteRef.current?.();
          return;
        }

        if (!hasParsingError && parsed) {
          const dsmlUnconverted = dsmlConvertFailedRef.current;
          dsmlConvertFailedRef.current = false;
          if (!dsmlUnconverted) {
            noTagRetryCountRef.current = 0;
          } else if (noTagRetryCountRef.current < MAX_NO_TAG_RETRY) {
            noTagRetryCountRef.current += 1;
            console.warn(
              `[DEBUG][NoTagRetry] No TAG_REGISTRY match → retry ${noTagRetryCountRef.current}/${MAX_NO_TAG_RETRY}`,
            );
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
          } else {
            console.warn(
              `[DEBUG][NoTagRetry] Retry limit reached (${MAX_NO_TAG_RETRY}) → giving up, keeping response as-is`,
            );
            noTagRetryCountRef.current = 0;
          }
        }

        if (!hasParsingError && parsed && onToolRequest && parsed.actions?.length > 0) {
          const executableActions = indexToolActions(parsed.actions);

          if (executableActions.length > 0) {
            const isAutoTrigger = true;

            onToolRequest(
              executableActions,
              assistantMessage,
              isAutoTrigger,
              TOOL_ACTION_TYPES.ACCEPT,
            );
          } else {
            onTurnCompleteRef.current?.();
          }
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

        if (error instanceof Error && error.name === 'AbortError') {
          setIsProcessingSync(false);
          return;
        }

        const errorMessage: Message = {
          id: `msg-${Date.now()}-error`,
          role: 'assistant',
          content: `Error: ${error instanceof Error ? error.message : JSON.stringify(error)}`,
          timestamp: Date.now(),
          isError: true,
        };

        onRequestErrorRef.current?.(errorMessage.content);

        const messagesWithError = [
          ...messagesRef.current.filter((m) => !m.isCancelled),
          errorMessage,
        ];
        setMessages(messagesWithError);
        messagesRef.current = messagesWithError;

        if (effectiveChatUuid) {
          saveConversation(
            sessionId,
            folderPath,
            messagesWithError,
            effectiveChatUuid,
            selectedTab || undefined,
            false,
            undefined,
            backendConversationIdRef.current || undefined,
            undefined,
            undefined,
            undefined,
            false,
            conversationOverridesRef.current,
          );
        }
        setIsProcessingSync(false);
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
    ],
  );

  /**
   * Handle tool action
   */
  const handleToolAction = useCallback(
    (
      actionId: string,
      actionType: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
      toolName?: string,
    ) => {
      // accept_all logic removed — only accept_once (now just "accept") is kept
    },
    [],
  );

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
        answers?: Record<string, any>;
        questions?: any[];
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
        promptLengthMode === 'none'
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
        undefined,
        false,
        effectiveOverridesForSelect,
      );

      if (parsedPayload && parsedPayload.answers) {
        const payload = parsedPayload;
        // ASSUMED: đang processing (vd queued receive_message chạy trước) thì chờ rảnh rồi mới gửi answer, tối đa ~2 phút; trước đây bị hủy nên answer mất
        const sendAnswer = (attempt: number) => {
          if (isProcessingRef.current) {
            if (attempt >= 600) {
              console.warn(
                `[Zen][handleSelectOption] Still processing after 2 minutes, dropping question answer`,
                { messageId },
              );
              return;
            }
            setTimeout(() => sendAnswer(attempt + 1), 200);
            return;
          }

          const promptText = formatQuestionAnswerPrompt(
            payload.questions || [],
            payload.answers || {},
          );
          sendMessage(promptText, undefined, undefined, undefined, true, undefined, true);
        };
        setTimeout(() => sendAnswer(0), 100);
      }
    },
    [selectedTab, sendMessage],
  );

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
      setBackendConversationId: (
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
      conversationToolOverrides,
      setConversationToolOverrides,
      handleToolAction,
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
      conversationToolOverrides,
      handleToolAction,
      handleSelectOption,
    ],
  );

  return returnValue;
};
