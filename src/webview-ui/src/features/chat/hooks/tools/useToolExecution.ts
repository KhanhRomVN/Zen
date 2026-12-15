import { loadToolLogic, getToolLogic } from '../../tools/tool-logic';
import { useState, useRef, useCallback, useEffect } from 'react';
import { Message } from '../../types/message.types';

import { parseAIResponse } from '../../processing/parsers/response/response.parser';
import { buildUnparsedSegmentsWarning } from '../../processing/validators/response.validator';
export { getPermissionDecision } from '../../utils/permission_utils.util';
import { getPermissionDecision, requiresManualApproval } from '../../utils/permission_utils.util';
import { isQuestionFullyAnswered } from '../../utils/question_utils.util';
import {
  applyInputTokenLimit,
  isToolResultError,
  stripToolResultFormatting,
} from '../../services/tool-result.service';
import { useToolHostEvents } from './useToolHostEvents';
import { extensionService, messageDispatcher } from '@/shared/platform/extension.service';
import {
  EXECUTION_STATUS,
  TOOL_ACTION_TYPES,
  TERMINAL_STATUS,
} from '../../constants/chat.constants';
import { getToolTimeout } from '../../tools/tool-tag.registry';
import { getExecutor } from '../../executors';
import { ProviderConnectionStore } from '../../stores/provider_connection.store';
import type { ExecutorContext, ExecutorOptions } from '../../types/executor.types';
import { TOOL_REGISTRY } from '@/features/chat/tools/tool.registry';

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
  toolFormat?: 'xml' | 'json';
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
  toolFormat = 'xml',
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

  const [terminalStatus, setTerminalStatus] = useState<
    Record<string, (typeof TERMINAL_STATUS)[keyof typeof TERMINAL_STATUS]>
  >({});

  const [clickedActions, setClickedActions] = useState<Set<string>>(new Set());
  const [rejectedActions, setRejectedActions] = useState<Set<string>>(new Set());

  const [singleLineReviewActions, setSingleLineReviewActions] = useState<
    Record<string, { action: any; actionId: string; messageId: string; messageObj: Message }>
  >({});

  // State for dangerous command warnings (sudo, rm -rf /, etc.)
  const [dangerousCommands, setDangerousCommands] = useState<
    Record<
      string,
      {
        actionId: string;
        commandText: string;
        folderPath?: string;
        reason: string;
      }
    >
  >({});

  const clickedActionsRef = useRef<Set<string>>(new Set());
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
    clickedActionsRef.current = clickedActions;
  }, [clickedActions]);

  useEffect(() => {
    toolOutputsRef.current = toolOutputs;
  }, [toolOutputs]);

  useToolHostEvents({
    setToolOutputs,
    setTerminalStatus,
    setSingleLineReviewActions,
    setDangerousCommands,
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
    async (action: any, bypassIgnore: boolean = false): Promise<string | null> => {
      const context = buildExecutorContext(action.responseNumber);
      const options: ExecutorOptions = { bypassIgnore };

      const executor = await getExecutor(
        action.type,
        pendingToolResolvers.current,
        commandStartTimes.current,
        earlyCommandResults.current,
      );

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
      actionOrActions: any,
      message: Message,
      isAutoTrigger: boolean = false,
      conversationToolOverrides: Record<string, 'auto'> = {},
      actionType?: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
    ) => {
      const responseNumber =
        message.role === 'assistant'
          ? (messagesRef?.current?.filter(
              (m) => m.role === 'assistant' && m.timestamp <= message.timestamp,
            ).length ?? undefined)
          : undefined;
      let wasInterruptedByManual = false;

      const actions = (Array.isArray(actionOrActions) ? actionOrActions : [actionOrActions]).map(
        (a, idx) => ({
          ...a,
          _index: a._index !== undefined ? a._index : idx,
        }),
      );

      if (
        message.mcpToolCalls?.length ||
        ProviderConnectionStore.get(message.providerId) === 'mcp'
      ) {
        for (const action of actions) {
          const actionId = action.actionId || `${message.id}-action-${action._index}`;
          const record: any = message.mcpToolCalls?.[action._index];
          const isError = !record || record.name !== action.type || !!record.is_error;
          const output =
            record?.name === action.type
              ? (record.output ?? '')
              : 'Tool call này không được thực thi qua MCP';
          clickedActionsRef.current.add(actionId);
          setToolOutputs((prev) => ({ ...prev, [actionId]: { output, isError } }));
          setClickedActions((prev) => new Set(prev).add(actionId));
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

        const isReject = actionType === TOOL_ACTION_TYPES.REJECT;
        const isAlreadyClicked = clickedActionsRef.current.has(actionId);

        if (isAutoTrigger && requiresManualApproval(action.type)) {
          skippedCount++;
          continue;
        }

        // FIXED: Only skip if already clicked AND this is an auto-trigger
        // When manually clicked (hasActionId = true), we should NOT skip even if already in clickedActions
        // because the first call just paused, and the second call after user click should execute
        if (!isReject && isAlreadyClicked && isAutoTrigger) {
          skippedCount++;
          continue;
        }

        const toolLogic = await loadToolLogic(action.type);
        if (toolLogic?.needsSingleLineReview) {
          const isSingleLine = toolLogic.needsSingleLineReview(action.params);
          if (isSingleLine) {
            wasInterruptedByManual = true;
            setSingleLineReviewActions((prev) => ({
              ...prev,
              [actionId]: {
                action: { ...action, actionId, responseNumber },
                actionId,
                messageId: message.id,
                messageObj: message,
              },
            }));
            setExecutionState({
              total: actions.length,
              completed: index,
              status: EXECUTION_STATUS.IDLE,
            });
            break;
          }
        }

        const decision = getPermissionDecision(action.type);
        const isConversationAuto = conversationToolOverrides[action.type] === 'auto';

        // Add to ref immediately (prevents re-execution of same action)
        // State update (setClickedActions) is deferred until after result is available
        // to keep it in the same React batch as setAvailableToolResultsBuffer,
        // preventing useEffect from flushing with incomplete buffer
        clickedActionsRef.current.add(actionId);

        let result: string | null = null;
        if (actionType === TOOL_ACTION_TYPES.REJECT) {
          // Get error message from toolOutputs if available
          const errorInfo = toolOutputsRef.current[actionId];
          const errorMessage = errorInfo?.isError ? errorInfo.output : null;

          // Extract file path from action params for better error context
          const filePath = action.params?.file_path || action.params?.path;
          const toolLabel = filePath ? `${action.type} for '${filePath}'` : action.type;

          result = errorMessage
            ? `Output: [${toolLabel}] Tool execution rejected by user due to error:\n${errorMessage}`
            : `Output: [${toolLabel}] Tool execution rejected by user.`;

          setRejectedActions((prev) => {
            const next = new Set(prev).add(actionId);
            return next;
          });
          window.postMessage({ command: 'markActionRejected', actionId }, '*');
        } else if (decision === TOOL_ACTION_TYPES.REJECT) {
          result = `Output: [${action.type}] Tool execution blocked by permission policy.`;
        } else {
          result = await executeSingleAction(
            { ...action, actionId, responseNumber },
            decision === 'allow' || isConversationAuto,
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

            if (
              action.type !== TOOL_REGISTRY.runCommand.id &&
              action.type !== TOOL_REGISTRY.listFiles.id
            ) {
              setToolOutputs((prev) => {
                const existing = prev[actionId];

                return {
                  ...prev,
                  [actionId]: {
                    output: cleanOutput,
                    isError,
                    terminalId: (action as any).params?.terminal_id,

                    version: (existing as any)?.version,
                    // Preserve originalError if this is a rejection and we already have an error
                    originalError:
                      existing?.originalError || (existing?.isError ? existing.output : undefined),
                  },
                };
              });
            }

            const finalTerminalId = (action as any).params?.terminal_id;
            if (finalTerminalId) {
              terminalToActionMap.current.set(finalTerminalId, actionId);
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
            setClickedActions((prev) => {
              const next = new Set(prev).add(actionId);
              clickedActionsRef.current = next;
              return next;
            });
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
            clickedActionsRef.current.has(id),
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

  const confirmSingleLineAction = useCallback(
    async (actionId: string) => {
      const reviewEntry = singleLineReviewActions[actionId];
      if (!reviewEntry) return;

      const { action, messageObj } = reviewEntry;

      setSingleLineReviewActions((prev) => {
        const next = { ...prev };
        delete next[actionId];
        return next;
      });

      clickedActionsRef.current.add(actionId);
      setClickedActions(new Set(clickedActionsRef.current));

      const result = await executeSingleAction(action, true);

      if (result !== null) {
        const cleanOutput = stripToolResultFormatting(result);
        const isError = isToolResultError(result);

        setToolOutputs((prev) => ({
          ...prev,
          [actionId]: {
            output: cleanOutput,
            isError,
          },
        }));

        window.postMessage(
          {
            command: isError ? 'markActionFailed' : 'markActionClicked',
            actionId,
          },
          '*',
        );

        setAvailableToolResultsBuffer((prev) => {
          const newBuffer = [...(prev[messageObj.id] || []), result];
          // Chỉ merge buffer — việc flush được xử lý bởi useEffect auto-flush
          return { ...prev, [messageObj.id]: newBuffer };
        });
      }
    },
    [singleLineReviewActions, executeSingleAction, messagesRef],
  );

  const rejectSingleLineAction = useCallback(
    (actionId: string) => {
      const reviewEntry = singleLineReviewActions[actionId];
      if (!reviewEntry) return;

      const { action, messageObj } = reviewEntry;

      setSingleLineReviewActions((prev) => {
        const next = { ...prev };
        delete next[actionId];
        return next;
      });

      setRejectedActions((prev) => new Set(prev).add(actionId));
      window.postMessage({ command: 'markActionRejected', actionId }, '*');

      const errorResult =
        getToolLogic(action.type)?.buildSingleLineRejection?.(action.params) ?? '';

      setAvailableToolResultsBuffer((prev) => {
        const newBuffer = [...(prev[messageObj.id] || []), errorResult];
        // Chỉ merge buffer — việc flush được xử lý bởi useEffect auto-flush
        return { ...prev, [messageObj.id]: newBuffer };
      });
    },
    [singleLineReviewActions, messagesRef],
  );

  const autoFlushCountRef = useRef(0);
  useEffect(() => {
    const bufferKeys = Object.keys(availableToolResultsBuffer);
    const hasBuffer = bufferKeys.some((key) => availableToolResultsBuffer[key].length > 0);

    if (!hasBuffer) {
      return;
    }

    autoFlushCountRef.current += 1;
    Object.entries(availableToolResultsBuffer).forEach(([messageId, buffer]) => {
      if (buffer.length === 0) return;

      const msg = messagesRef?.current.find((m) => m.id === messageId);
      if (!msg) return;

      const parsed = parseAIResponse(msg.content, toolFormat);
      const hasQuestion = !!parsed.question;
      const isQuestionAnswered = hasQuestion ? isQuestionFullyAnswered(msg.selectedOption) : true;

      const allActionIds = parsed.actions.map((_, idx: number) => `${msg.id}-action-${idx}`);
      const allToolsDone = allActionIds.every((id) => clickedActionsRef.current.has(id));

      // CRITICAL FIX: Check buffer length matches action count
      // clickedActionsRef updates immediately (sync), but buffer updates via setState (async)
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
  }, [messagesRef?.current, clickedActions, availableToolResultsBuffer]);

  /**
   * Proceed with a dangerous command — gửi lại message runCommand với flag bypass.
   * Promise resolver vẫn còn trong pendingToolResolvers nên kết quả sẽ được nhận bình thường.
   */
  const proceedDangerousCommand = useCallback(
    (actionId: string) => {
      const entry = dangerousCommands[actionId];
      if (!entry) return;

      // Xóa khỏi state để UI hết hiển thị cảnh báo
      setDangerousCommands((prev) => {
        const next = { ...prev };
        delete next[actionId];
        return next;
      });

      // Gửi lại lệnh với _bypassDangerCheck=true
      extensionService.postMessage({
        command: 'runCommand',
        commandText: entry.commandText,
        folderPath: entry.folderPath,
        actionId: actionId,
        _bypassDangerCheck: true,
      });
    },
    [dangerousCommands],
  );

  /**
   * Cancel a dangerous command — resolve promise với thông báo rejected.
   */
  const cancelDangerousCommand = useCallback(
    (actionId: string) => {
      const entry = dangerousCommands[actionId];
      if (!entry) return;

      // Xóa khỏi state
      setDangerousCommands((prev) => {
        const next = { ...prev };
        delete next[actionId];
        return next;
      });

      // Resolve pending promise với error message
      if (pendingToolResolvers.current.has(actionId)) {
        const resolver = pendingToolResolvers.current.get(actionId)!;
        const resultMsg = `Output: [run_command for '${entry.commandText}'] Error - Command cancelled by user (dangerous command detected: ${entry.reason})\n\`\`\`\n\n\`\`\``;
        resolver(resultMsg);
        pendingToolResolvers.current.delete(actionId);
        commandStartTimes.current.delete(actionId);
      }

      // Đánh dấu rejected trên UI
      window.postMessage({ command: 'markActionRejected', actionId }, '*');
    },
    [dangerousCommands],
  );

  return {
    executionState,
    toolOutputs,
    setToolOutputs,
    clickedActions,
    rejectedActions,
    terminalStatus,
    handleToolRequest,
    singleLineReviewActions,
    confirmSingleLineAction,
    rejectSingleLineAction,
    dangerousCommands,
    proceedDangerousCommand,
    cancelDangerousCommand,
  };
};
