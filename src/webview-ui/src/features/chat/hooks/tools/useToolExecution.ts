
import { DEFAULT_TOOL_FORMAT } from '@/shared/types/tool-format';
import type { ToolFormat } from '@/shared/types/tool-format';
import { useState, useRef, useCallback, useEffect } from 'react';
import { Message } from '../../types/chat/message.types';

import { parseAIResponse } from '../../processing/parsers/response/response.parser';
import { buildUnparsedSegmentsWarning } from '../../processing/validators/response.validator';
import { isToolClickable } from '../../tools/tool-tag.registry';
import { isQuestionFullyAnswered } from '../../tools/question/question-draft.util';
import {
  applyInputTokenLimit,
  isToolResultError,
  stripToolResultFormatting,
} from './tool-result.service';
import { useToolHostEvents } from './useToolHostEvents';
import { extensionService, messageDispatcher } from '@/shared/platform/extension.service';
import {
  EXECUTION_STATUS,

} from '../../constants/execution-status.constants';
import { getToolTimeout } from '../../tools/tool-tag.registry';
import { getToolExecutor } from '../../tools';
import { ProviderConnectionTypeStore } from '../../stores/provider_connection_type.store';
import type {
  ExecutableToolAction,
  ExecutorContext,
  ExecutorOptions,
} from '../../types/tool/executor.types';
import { TOOL_REGISTRY } from '@/features/chat/tools/tool.registry';
import type { ToolAction } from '../../types/chat/response.types';

type ToolRequestAction = ToolAction & { actionId?: string; _index?: number };

interface UseToolExecutionProps {
  sendMessage: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipFirstRequestLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
  ) => Promise<void>;
  conversationIdRef?: React.MutableRefObject<string>;
  messagesRef?: React.MutableRefObject<Message[]>;
  /** When true, all pending auto-flush sends are suppressed (set by stop button) */
  isStoppedRef?: React.MutableRefObject<boolean>;
  /** Tool call format for this conversation */
  toolFormat?: ToolFormat;
  /** Trả về max_input_token của model hiện tại (null = không giới hạn) */
  getMaxInputTokens?: () => number | null;
  /** Id workflow agent của tab này (null = chat code thường) */
  workflowAgentId?: string | null;
}

export const useToolExecution = ({
  sendMessage,
  conversationIdRef,
  messagesRef,
  isStoppedRef,
  toolFormat = DEFAULT_TOOL_FORMAT,
  getMaxInputTokens,
  workflowAgentId = null,
}: UseToolExecutionProps) => {
  const [executionState, setExecutionState] = useState<{
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  }>({ total: 0, completed: 0, status: EXECUTION_STATUS.IDLE });

  const [toolOutputs, setToolOutputs] = useState<
    Record<
      string,
      {
        output: string;
        isError: boolean;
        terminalId?: string;
        originalError?: string; // Preserve original error message from validation
      }
    >
  >({});


  const startedActionIdsRef = useRef<Set<string>>(new Set());




  const toolOutputsRef = useRef(toolOutputs);
  const pendingToolResolvers = useRef<Map<string, (result: string | null) => void>>(new Map());
  const commandStartTimes = useRef<Map<string, number>>(new Map());
  const earlyCommandResults = useRef<Map<string, any>>(new Map());
  const handleSendMessageRef = useRef(sendMessage);
  const getMaxInputTokensRef = useRef(getMaxInputTokens);
  getMaxInputTokensRef.current = getMaxInputTokens;

  const limitGuard = (content: string): string =>
    applyInputTokenLimit(content, getMaxInputTokensRef.current?.() ?? null);

  const [availableToolResultsBuffer, setAvailableToolResultsBuffer] = useState<{
    [messageId: string]: string[];
  }>({});

  const terminalToActionMap = useRef<Map<string, string>>(new Map());
  const flushedMessageIdsRef = useRef<Set<string>>(new Set());
  const availableToolResultsBufferRef = useRef<{
    [messageId: string]: string[];
  }>({});

  // Sync ref với state để tránh stale closure trong handleToolRequest
  useEffect(() => {
    availableToolResultsBufferRef.current = availableToolResultsBuffer;
  }, [availableToolResultsBuffer]);

  useEffect(() => {
    handleSendMessageRef.current = sendMessage;
  }, [sendMessage]);

  

  useEffect(() => {
    toolOutputsRef.current = toolOutputs;
  }, [toolOutputs]);

  useToolHostEvents({
    setToolOutputs,
    pendingToolResolvers,
    terminalToActionMap,
    commandStartTimes,
    earlyCommandResults,
  });

  // Build executor context
  const buildExecutorContext = useCallback(
    (responseNumber?: number): ExecutorContext => {
      return {
        setToolOutputs,
        conversationIdRef,
        getToolTimeout,
        extensionService,
        messageDispatcher,
        // Extended fields for run_command and other special executors
        pendingToolResolvers: pendingToolResolvers.current,
        commandStartTimes: commandStartTimes.current,
        earlyCommandResults: earlyCommandResults.current,
        responseNumber,
        workflowAgentId,
      };
    },
    [setToolOutputs, conversationIdRef, workflowAgentId],
  );

  const executeSingleAction = useCallback(
    async (action: ExecutableToolAction, bypassIgnore: boolean = false): Promise<string | null> => {
      const context = buildExecutorContext(action.responseNumber);
      const options: ExecutorOptions = { bypassIgnore };

      const executor = await getToolExecutor(action.type, {
        pendingToolResolvers: pendingToolResolvers.current,
        commandStartTimes: commandStartTimes.current,
        earlyCommandResults: earlyCommandResults.current,
      });

      if (!executor) {
        console.warn(`[Zen][tool] No executor for type: "${action.type}"`);
        return null;
      }

      return await executor.execute(action, context, options);
    },
    [buildExecutorContext],
  );

  const handleToolRequest = useCallback(
    async (
      actionOrActions: ToolRequestAction | ToolRequestAction[],
      message: Message,
      isAutoTrigger: boolean = false,
    ) => {
      const responseNumber =
        message.role === 'assistant'
          ? (messagesRef?.current?.filter(
              (m) => m.role === 'assistant' && m.timestamp <= message.timestamp,
            ).length ?? undefined)
          : undefined;


      const actions = (Array.isArray(actionOrActions) ? actionOrActions : [actionOrActions]).map(
        (a, idx) => ({
          ...a,
          _index: a._index !== undefined ? a._index : idx,
        }),
      );

      if (
        message.mcpToolCalls?.length ||
        ProviderConnectionTypeStore.get(message.providerId) === 'mcp'
      ) {
        for (const action of actions) {
          const actionId = action.actionId || `${message.id}-action-${action._index}`;
          const record: any = message.mcpToolCalls?.[action._index];
          const isError = !record || record.name !== action.type || !!record.is_error;
          const output =
            record?.name === action.type
              ? (record.output ?? '')
              : 'Tool call này không được thực thi qua MCP';
          startedActionIdsRef.current.add(actionId);
          setToolOutputs((prev) => ({ ...prev, [actionId]: { output, isError } }));
          window.postMessage(
            { command: isError ? 'markActionFailed' : 'markActionClicked', actionId },
            '*',
          );
        }
        setExecutionState({
          total: actions.length,
          completed: actions.length,
          status: EXECUTION_STATUS.DONE,
        });
        return;
      }

      const validResults: string[] = [];
      let skippedCount = 0;
      setExecutionState({
        total: actions.length,
        completed: 0,
        status: EXECUTION_STATUS.RUNNING,
      });

      for (let index = 0; index < actions.length; index++) {
        const action = actions[index];
        const actionId = action.actionId || `${message.id}-action-${action._index}`;

        const isAlreadyStarted = startedActionIdsRef.current.has(actionId);


        // FIXED: Only skip if already clicked AND this is an auto-trigger
        // When manually clicked (hasActionId = true), we should NOT skip even if already in clickedActions
        // because the first call just paused, and the second call after user click should execute
        if (isAlreadyStarted && isAutoTrigger) {
          skippedCount++;
          continue;
        }



        // Add to ref immediately (prevents re-execution of same action)
        startedActionIdsRef.current.add(actionId);

        let result: string | null = null;
        if (!isToolClickable(action.type)) {
          result = `Output: [${action.type}] Tool execution blocked by permission policy.`;
        } else {
          result = await executeSingleAction(
            { ...action, actionId, responseNumber },
            true,
          );
        }

        if (result !== null) {
          const isDisplayOnly = result === '__DISPLAY_ONLY__';

          if (!isDisplayOnly) {
            validResults.push(result);
          }

          if (!isDisplayOnly) {
            const cleanOutput = stripToolResultFormatting(result);
            const isError = isToolResultError(result);

            if (action.type !== TOOL_REGISTRY.runCommand.id) {
              setToolOutputs((prev) => {
                const existing = prev[actionId];
                if (
                  action.type === TOOL_REGISTRY.listFiles.id &&
                  !isError &&
                  Array.isArray(existing?.output)
                ) {
                  return prev;
                }

                return {
                  ...prev,
                  [actionId]: {
                    output: cleanOutput,
                    isError,
                    

                    version: (existing as any)?.version,
                    // Preserve originalError if this is a rejection and we already have an error
                    originalError:
                      existing?.originalError || (existing?.isError ? existing.output : undefined),
                  },
                };
              });
            }


            setExecutionState((prev) => ({
              ...prev,
              completed: prev.completed + 1,
            }));

            window.postMessage(
              {
                command: isError ? 'markActionFailed' : 'markActionClicked',
                actionId,
              },
              '*',
            );
          }
        } else {
          setExecutionState((prev) => ({
            ...prev,
            status: EXECUTION_STATUS.ERROR,
          }));
          break;
        }
      }

      const allActionsPreSkipped = skippedCount === actions.length;
      if (allActionsPreSkipped) {
        setExecutionState((prev) =>
          prev.status === EXECUTION_STATUS.ERROR
            ? prev
            : { ...prev, status: EXECUTION_STATUS.DONE },
        );
        return;
      }

      setExecutionState((prev) => (prev.status === 'error' ? prev : { ...prev, status: 'done' }));

      // Merge buffer THỦ CÔNG trước để ref có giá trị ngay lập tức
      // (setAvailableToolResultsBuffer callback chạy bất đồng bộ, không dùng được cho flush)
      const prevBuf = availableToolResultsBufferRef.current;
      const mergedBuffer = [...(prevBuf[message.id] || []), ...validResults];
      const nextBuf = { ...prevBuf, [message.id]: mergedBuffer };
      availableToolResultsBufferRef.current = nextBuf;

      // Đồng bộ state (không cần đọc lại từ đây)
      setAvailableToolResultsBuffer(nextBuf);

      // Flush đồng bộ nếu tất cả actions đã hoàn thành
      {
        const buffer = mergedBuffer;
        const hasBuffer = buffer.length > 0;
        const alreadyFlushed = flushedMessageIdsRef.current.has(message.id);

        if (!hasBuffer || alreadyFlushed) {
        } else {
          const parsed = parseAIResponse(message.content, toolFormat);
          const allActionIds = parsed.actions.map(
            (_: any, idx: number) => `${message.id}-action-${idx}`,
          );
          const isAllComplete = allActionIds.every((id: string) =>
            startedActionIdsRef.current.has(id),
          );

          if (!isAllComplete) {
          } else if (!handleSendMessageRef.current) {
          } else if (isStoppedRef?.current) {
          } else {
            const currentMessage = messagesRef?.current.find((m) => m.id === message.id);
            const selectedOption = currentMessage?.selectedOption;
            const hasQuestion = !!parsed.question;
            const isQuestionAnswered = hasQuestion ? isQuestionFullyAnswered(selectedOption) : true;

            if (!isQuestionAnswered) {
            } else {
              flushedMessageIdsRef.current.add(message.id);
              const hasAnyError = buffer.some(isToolResultError);

              // 🔧 Check if any error is from malformed tool (MISSING_PARAMS, INVALID_XML, etc.)
              const hasMalformedToolError = buffer.some((r: string) => {
                const errorMatch = r.match(
                  /Result: Error - (MISSING_PARAMS|INVALID_XML|MALFORMED_TOOL|PARSE_ERROR):/,
                );
                return !!errorMatch;
              });

              // Build final content with tool results
              let finalContent = buffer.join('\n\n');

              if (selectedOption) {
                const questionTitle =
                  parsed.question?.type === 'question'
                    ? (parsed.question as any).title
                    : 'Question';
                finalContent = `[question: "${questionTitle || 'Question'}"] Answer: ${selectedOption}\n\n${finalContent}`;
              }

              const unparsedWarning = buildUnparsedSegmentsWarning(parsed);
              if (unparsedWarning) {
                finalContent = `${finalContent}\n\n${unparsedWarning}`;
              }

              finalContent = limitGuard(finalContent);

              try {
                const result = handleSendMessageRef.current(
                  finalContent,
                  undefined,
                  undefined,
                  undefined,
                  !hasAnyError || hasMalformedToolError, // 🔧 Skip wrapping for ANY error (including malformed)
                  allActionIds,
                  !hasAnyError,
                );

                if (result instanceof Promise) {
                  result.catch(() => {});
                }
              } catch (err) {
                throw err;
              }

              // Clear buffer
              setAvailableToolResultsBuffer((prev) => {
                const next = { ...prev };
                delete next[message.id];
                availableToolResultsBufferRef.current = next;
                return next;
              });
            }
          }
        }
      }
    },
    [executeSingleAction, messagesRef],
  );


  useEffect(() => {
    const bufferKeys = Object.keys(availableToolResultsBuffer);
    const hasBuffer = bufferKeys.some((key) => availableToolResultsBuffer[key].length > 0);

    if (!hasBuffer) {
      return;
    }

    Object.entries(availableToolResultsBuffer).forEach(([messageId, buffer]) => {
      if (buffer.length === 0) return;

      const msg = messagesRef?.current.find((m) => m.id === messageId);
      if (!msg) return;

      const parsed = parseAIResponse(msg.content, toolFormat);
      const hasQuestion = !!parsed.question;
      const isQuestionAnswered = hasQuestion ? isQuestionFullyAnswered(msg.selectedOption) : true;

      const allActionIds = parsed.actions.map((_, idx: number) => `${msg.id}-action-${idx}`);
      const allToolsDone = allActionIds.every((id) => startedActionIdsRef.current.has(id));

      // CRITICAL FIX: Check buffer length matches action count
      // startedActionIdsRef updates immediately (sync), but buffer updates via setState (async)
      // This prevents premature flush when actions are clicked but results not yet in buffer
      const expectedResultCount = parsed.actions.length;
      const actualResultCount = buffer.length;
      const hasAllResults = actualResultCount >= expectedResultCount;

      if (
        allToolsDone &&
        hasAllResults &&
        isQuestionAnswered &&
        !flushedMessageIdsRef.current.has(messageId)
      ) {
        if (handleSendMessageRef.current && !isStoppedRef?.current) {
          flushedMessageIdsRef.current.add(messageId);
          let finalContent = buffer.join('\n\n');
          if (msg.selectedOption) {
            const questionTitle =
              parsed.question?.type === 'question' ? (parsed.question as any).title : 'Question';
            finalContent = `[question: "${questionTitle || 'Question'}"] Answer: ${msg.selectedOption}\n\n${finalContent}`;
          }

          const unparsedWarning = buildUnparsedSegmentsWarning(parsed);
          if (unparsedWarning) {
            finalContent = `${finalContent}\n\n${unparsedWarning}`;
          }

          finalContent = limitGuard(finalContent);

          handleSendMessageRef.current(
            finalContent,
            undefined,
            undefined,
            undefined,
            true,
            allActionIds,
            true,
          );

          setAvailableToolResultsBuffer((prev) => {
            const next = { ...prev };
            delete next[messageId];
            return next;
          });
        }
      }
    });
  }, [messagesRef?.current, availableToolResultsBuffer]);

  return {
    executionState,
    toolOutputs,
    setToolOutputs,
    handleToolRequest,
  };
};
