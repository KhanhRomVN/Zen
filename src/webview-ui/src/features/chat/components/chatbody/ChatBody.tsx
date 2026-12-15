/**
 * ------------------------------------------------------------------
 * ChatBody
 * ------------------------------------------------------------------
 * Container chính hiển thị danh sách tin nhắn trong cuộc trò chuyện.
 * Quản lý parsing nội dung AI, xử lý tool actions,
 * và điều khiển hành vi cuộn (auto-scroll). Tích hợp các thành phần con
 * như SearchBar và MessageBox.
 *
 * Main features:
 * - Caching kết quả parse message để tối ưu hiệu suất
 * - Tự động cuộn xuống đáy khi có tin nhắn mới (có thể tạm dừng)
 * - Hiển thị skeleton loading khi khởi tạo conversation
 * - Hỗ trợ tìm kiếm nhanh trong toàn bộ nội dung chat
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ─
import React, { useRef, useEffect, useMemo, useState } from 'react';

// ── Services & Contexts ──

import { useSensitiveReadStore } from '../../stores/sensitive_read.store';
import { useSettings } from '@/context/SettingsContext';
import MessageBar from './aimessagebox/MessageBar';

// ── Hooks ──
import { useCollapseSections } from '../../hooks/ui/useCollapseSections';
import { useToolActions } from '../../hooks/tools/useToolActions';
import { useScrollBehavior } from '../../hooks/ui/useScrollBehavior';
import { useMessageActions } from '../../hooks/messages/useMessageActions';

// ── Components
import SearchBar from './SearchBar';
import MessageBoxWithErrorBoundary from './MessageBox';
import ToolSection from './ToolSection';
import { ToolRow } from '../../tools/shared/tool-row';
import { isCollapsibleTool } from '../../tools/tool.registry';
import { MarkdownRenderer } from '../../tools/markdown';
import { getToolRenderer } from '../../tools';
import { parseAgentMessage } from '../../hooks/workflow/useWorkflowInbox';

import WaitingIndicator from './WaitingIndicator';
import OtherAgentsActivity from './OtherAgentsActivity';
import QueuedMessages from './QueuedMessages';
import RetryConfirmDrawer from '../revert/RetryConfirmDrawer';
// ── Types ─
import { ExtendedChatBodyProps } from '../../types/chat-body.types';
import { TOOL_REGISTRY } from '@/features/chat/tools/tool.registry';
import { parseQuestionAnswerTag } from '@/features/chat/utils/question-answer.util';

export type { ExtendedChatBodyProps };
// ─── Component ─────────────────────────────────────────────────────────
const ChatBodySkeleton: React.FC = () => {
  // ── Render ──
  return (
    <div
      className="chat-body-skeleton-scroll"
      style={{
        flex: 1,
        overflowY: 'hidden',
        overflowX: 'hidden',
        padding: 'var(--spacing-lg)',
        paddingLeft: '12px',
        backgroundColor: 'var(--secondary-bg)',
        paddingBottom: '200px',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--spacing-md)',
        fontSize: '14px',
      }}
    >
      {/* User Message Skeleton */}
      {[1, 2, 3, 4, 5].map((i) => (
        <React.Fragment key={i}>
          {/* User Message */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              animation: 'skeleton-pulse 1.5s ease-in-out infinite',
              animationDelay: `${i * 0.1}s`,
            }}
          >
            <div
              style={{
                height: '60px',
                backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                borderRadius: '8px',
                border: '1px solid var(--vscode-widget-border, rgba(128,128,128,0.2))',
              }}
            />
          </div>

          {/* Assistant Message */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              animation: 'skeleton-pulse 1.5s ease-in-out infinite',
              animationDelay: `${i * 0.1 + 0.15}s`,
            }}
          >
            {/* Message Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <div
                style={{
                  width: '80px',
                  height: '16px',
                  backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                  borderRadius: '4px',
                }}
              />
              <div
                style={{
                  width: '120px',
                  height: '16px',
                  backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                  borderRadius: '4px',
                }}
              />
            </div>

            {/* Message Content Lines */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '12px',
                backgroundColor: 'var(--vscode-editor-background, rgba(0,0,0,0.2))',
                borderRadius: '8px',
                border: '1px solid var(--vscode-widget-border, rgba(128,128,128,0.15))',
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: '14px',
                  backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                  borderRadius: '4px',
                }}
              />
              <div
                style={{
                  width: '95%',
                  height: '14px',
                  backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                  borderRadius: '4px',
                }}
              />
              <div
                style={{
                  width: '85%',
                  height: '14px',
                  backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                  borderRadius: '4px',
                }}
              />
              <div
                style={{
                  width: '90%',
                  height: '14px',
                  backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                  borderRadius: '4px',
                }}
              />
            </div>

            {/* Tool Action Skeleton */}
            {i === 2 && (
              <div
                style={{
                  display: 'flex',
                  gap: '8px',
                  padding: '12px',
                  backgroundColor: 'var(--vscode-editor-background, rgba(0,0,0,0.2))',
                  borderRadius: '8px',
                  border: '1px solid var(--vscode-widget-border, rgba(128,128,128,0.15))',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                    borderRadius: '4px',
                  }}
                />
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div
                    style={{
                      width: '150px',
                      height: '14px',
                      backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                      borderRadius: '4px',
                    }}
                  />
                  <div
                    style={{
                      width: '80%',
                      height: '12px',
                      backgroundColor: 'var(--vscode-input-background, rgba(255,255,255,0.05))',
                      borderRadius: '4px',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </React.Fragment>
      ))}

      <style>{`
        @keyframes skeleton-pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
    </div>
  );
};

// ASSUMED: chỉ các tool đọc/tra cứu ít thông tin được gộp vào section collapse; mọi tool khác luôn hiện toolUI

const ChatBodyInternal: React.FC<ExtendedChatBodyProps> = ({
  messages,
  isProcessing,
  onSendToolRequest,
  onSendMessage,
  executionState,
  toolOutputs,
  terminalStatus,
  firstRequestMessageId,
  onLoadConversation,
  activeTerminalIds,
  attachedTerminalIds,
  conversationId,
  onToolAction,
  onSelectOption,
  isRestored = false,
  isContinuing = false,

  hasInitialMessage = false,
  onRevertConversation,
  onRegenerateRequest,
  onAutoScrollPausedChange,
  scrollToBottomRef,
  singleLineReviewActions,
  onConfirmSingleLineAction,
  onRejectSingleLineAction,
  isSearchOpen = false,
  searchQuery = '',
  onSearchQueryChange,
  onCloseSearch,

  onBackToHome,
  isLoadingConversation = false,
  canRegenerate = true,
  toolFormat = 'xml',
  dangerousCommands,
  onProceedDangerousCommand,
  onCancelDangerousCommand,
  workflowAgentId,
}: ExtendedChatBodyProps) => {
  const hasStreamingContent = !!messages[messages.length - 1]?.hasReceivedContent;
  const { showMetadataBar } = useSettings();
  const sensitivePending = useSensitiveReadStore((state) => state.pending);
  const hasSensitive = (messageId: string) =>
    Object.keys(sensitivePending).some((k) => k.startsWith(`${messageId}-action-`));
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Refs to manage waiting timer without causing unnecessary re-renders of the whole list
  const requestStartTimeRef = useRef<number | null>(null);
  const hasProcessedRef = useRef(false);
  if (isProcessing) hasProcessedRef.current = true;
  const prevIsProcessingRef = useRef<boolean>(false);

  // Detect rising edge of isProcessing to capture start time synchronously during render
  if (isProcessing && !prevIsProcessingRef.current) {
    requestStartTimeRef.current = Date.now();
  } else if (!isProcessing && prevIsProcessingRef.current) {
    requestStartTimeRef.current = null;
  }
  prevIsProcessingRef.current = isProcessing;

  const parsedMessages = messages;

  const { collapsedSections, toggleCollapse } = useCollapseSections();
  const { clickedActions, handleToolClick, failedActions, rejectedActions } = useToolActions({
    onSendToolRequest,
    onToolAction,
    parsedMessages,
    isProcessing,
    isRestored,
    conversationId: conversationId ?? null, // P0-06: Pass conversationId for reset tracking
  });
  const { autoScrollPaused, scrollToBottom } = useScrollBehavior(
    messagesEndRef,
    bodyRef,
    messages,
    isProcessing,
  );
  const {
    handleRegenerateRequest,
    handleEditRequest,
    handleRetryRequest: retryRequest,
  } = useMessageActions({
    messages,
    onSendMessage,
    onRevertConversation,
  });
  const [pendingRetryId, handleRetryRequest] = useState<string | null>(null);

  const prevPausedRef = useRef(false);
  useEffect(() => {
    if (autoScrollPaused !== prevPausedRef.current) {
      prevPausedRef.current = autoScrollPaused;
      onAutoScrollPausedChange?.(autoScrollPaused);
    }
  }, [autoScrollPaused, onAutoScrollPausedChange]);

  useEffect(() => {
    if (scrollToBottomRef) scrollToBottomRef.current = scrollToBottom;
  }, [scrollToBottom, scrollToBottomRef]);

  const visibleMessages = useMemo(
    () =>
      messages.filter(
        (msg) =>
          (!msg.uiHidden || (msg.role === 'user' && !!parseAgentMessage(msg.content))) &&
          !msg.isCancelled,
      ),
    [messages, firstRequestMessageId],
  );

  const lastAssistantIndex = useMemo(() => {
    for (let i = visibleMessages.length - 1; i >= 0; i--) {
      if (visibleMessages[i].role === 'assistant') return i;
    }
    return -1;
  }, [visibleMessages]);

  return (
    <div
      ref={bodyRef}
      className="chat-body-scroll"
      style={{
        flex: 1,
        overflowY: 'auto',
        overflowX: 'hidden',
        padding: 'var(--spacing-lg)',
        paddingLeft: '24px',
        backgroundColor: 'var(--secondary-bg)',
        paddingBottom: visibleMessages.length > 0 ? '200px' : 'var(--spacing-lg)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--spacing-md)',
        fontSize: '14px',
        position: 'relative',
      }}
    >
      {isLoadingConversation ? (
        <ChatBodySkeleton />
      ) : (
        <div
          className="chat-body-inner"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0,
            width: '100%',
            maxWidth: 900,
            margin: '0 auto',
          }}
        >
          {isSearchOpen && (
            <SearchBar
              searchQuery={searchQuery}
              onSearchQueryChange={onSearchQueryChange}
              onCloseSearch={onCloseSearch}
              bodyRef={bodyRef}
            />
          )}

          {(() => {
            // Calculate global response count from ALL messages (not just visible)
            let globalResponseCount = 0;
            const messageToResponseNumber = new Map<string, number>();
            messages.forEach((msg) => {
              if (msg.role === 'assistant') {
                globalResponseCount++;
                messageToResponseNumber.set(msg.id, globalResponseCount);
              }
            });

            const renderOne = (
              message: (typeof visibleMessages)[number],
              index: number,
              inSection = false,
              actionFilter?: (actionIndex: number) => boolean,
              hideMessageBar = false,
            ): React.ReactNode => {
              const parsedMessage = parsedMessages.find((pm) => pm.id === message.id);
              if (!parsedMessage?.parsed) return null;
              // Response đang chờ: không render gì (kể cả MessageBar), chỉ có WaitingIndicator
              if (
                isProcessing &&
                message.role === 'assistant' &&
                index === visibleMessages.length - 1
              )
                return null;

              const currentResponseNumber =
                message.role === 'assistant'
                  ? messageToResponseNumber.get(message.id) || null
                  : null;

              const msgIdx = messages.findIndex((m) => m.id === message.id);
              const nextUserMessage = messages.slice(msgIdx + 1).find((m) => m.role === 'user');
              const previousAssistantMessage = messages
                .slice(0, msgIdx)
                .reverse()
                .find((m) => m.role === 'assistant');

              const nextVisibleMessage = visibleMessages[index + 1];
              const hasNextAssistantMessage = nextVisibleMessage?.role === 'assistant';

              return (
                <MessageBoxWithErrorBoundary
                  key={message.id}
                  message={{
                    ...message,
                    questionAnswers: getAnswers(message) ?? message.questionAnswers,
                  }}
                  parsedContent={
                    inSection
                      ? {
                          ...parsedMessage.parsed,
                          contentBlocks: parsedMessage.parsed.contentBlocks.filter(
                            (b: any) =>
                              (b.type === 'tool' &&
                                (!actionFilter || actionFilter(b.actionIndex))) ||
                              // ASSUMED: actionFilter(Infinity) = bộ lọc phần đuôi (idx >= doneCount) nên giữ lại question chưa trả lời
                              (b.type === 'question' && (!actionFilter || actionFilter(Infinity))),
                          ),
                        }
                      : parsedMessage.parsed
                  }
                  nextUserMessage={nextUserMessage}
                  responseNumber={currentResponseNumber}
                  isGenerating={isProcessing && index === visibleMessages.length - 1}
                  isCollapsed={
                    message.role === 'user' ? collapsedSections.has(`prompt-${message.id}`) : false
                  }
                  onToggleCollapse={() => toggleCollapse(`prompt-${message.id}`)}
                  clickedActions={clickedActions}
                  failedActions={failedActions}
                  rejectedActions={rejectedActions}
                  onToolClick={handleToolClick}
                  executionState={executionState}
                  isLastMessage={
                    message.role === 'assistant' &&
                    (index === visibleMessages.length - 1 || index === lastAssistantIndex) &&
                    !hasNextAssistantMessage
                  }
                  hasNextAssistantMessage={hasNextAssistantMessage}
                  toolOutputs={toolOutputs}
                  terminalStatus={terminalStatus}
                  allMessages={messages}
                  activeTerminalIds={activeTerminalIds}
                  attachedTerminalIds={attachedTerminalIds}
                  conversationId={conversationId}
                  previousAssistantMessage={previousAssistantMessage}
                  isRestored={isRestored}
                  onSendMessage={onSendMessage}
                  onSelectOption={onSelectOption}
                  onRevertConversation={onRevertConversation}
                  onRegenerateRequest={handleRegenerateRequest}
                  {...({ onEditRequest: handleEditRequest } as any)}
                  singleLineReviewActions={singleLineReviewActions}
                  onConfirmSingleLineAction={onConfirmSingleLineAction}
                  onRejectSingleLineAction={onRejectSingleLineAction}

                  onBackToHome={onBackToHome}
                  onRetryRequest={handleRetryRequest}
                  canRegenerate={canRegenerate}
                  hideMessageBar={hideMessageBar}
                  dangerousCommands={dangerousCommands}
                  onProceedDangerousCommand={onProceedDangerousCommand}
                  onCancelDangerousCommand={onCancelDangerousCommand}
                />
              );
            };

            // ASSUMED: message cuối có action xong lẫn chờ duyệt thì tách: action xong đầu message vào section, phần còn lại hiện bình thường
            const leadingDoneByMessage = new Map<string, number>();
            // ASSUMED: questionAnswers có thể mất khỏi message (cache/sync), nên suy lại từ thẻ <question-answer> của user message ngay sau
            const getAnswers = (
              m: (typeof visibleMessages)[number],
            ): Record<string, any> | undefined => {
              if (m.role !== 'assistant') return undefined;
              if (m.questionAnswers && Object.keys(m.questionAnswers).length > 0)
                return m.questionAnswers;
              const at = messages.findIndex((x) => x.id === m.id);
              const answerMsg = messages
                .slice(at + 1)
                .find((x) => x.role === 'user' && parseQuestionAnswerTag(x.content));
              return answerMsg
                ? (parseQuestionAnswerTag(answerMsg.content) ?? undefined)
                : undefined;
            };
            const isAnsweredQuestion = (m: (typeof visibleMessages)[number]): boolean => {
              if (m.role !== 'assistant') return false;
              const blocks: any[] =
                parsedMessages.find((pm) => pm.id === m.id)?.parsed?.contentBlocks ?? [];
              const questions = blocks.filter((b) => b.type === 'question');
              return (
                questions.length > 0 &&
                blocks.every((b) =>
                  ['question', 'markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type),
                ) &&
                questions.every(
                  (b) =>
                    b.questions?.length > 0 &&
                    b.questions.every((q: any) => getAnswers(m)?.[q.id] !== undefined),
                )
              );
            };
            const renderQuestionRow = (
              m: (typeof visibleMessages)[number],
              index: number,
            ): React.ReactNode => (
              <div key={m.id}>
                {showMetadataBar && (
                  <MessageBar
                    responseNumber={messageToResponseNumber.get(m.id)!}
                    message={m}
                    previousUserMessage={
                      messages
                        .slice(
                          0,
                          messages.findIndex((x) => x.id === m.id),
                        )
                        .reverse()
                        .find((x) => x.role === 'user') ?? null
                    }
                    onRetryRequest={() => handleRetryRequest(m.id)}
                    onRevertConversation={onRevertConversation}
                    conversationId={conversationId}
                    canRegenerate={canRegenerate}
                  />
                )}
                <ToolRow toolIcon="question" name="Question" tone="success">
                  <div className="tr-flat">{renderOne(m, index, false, undefined, true)}</div>
                </ToolRow>
              </div>
            );
            // ASSUMED: mọi message tool đã chạy xong đều thành section collapse; message cuối đang chạy hoặc còn chờ duyệt không gộp
            const isGroupable = (
              message: (typeof visibleMessages)[number],
              index: number,
            ): boolean => {
              if (message.role !== 'assistant') return false;
              if (isAnsweredQuestion(message)) return true;
              if (isProcessing && index === visibleMessages.length - 1 && !hasSensitive(message.id))
                return false;
              const parsed = parsedMessages.find((pm) => pm.id === message.id)?.parsed;
              if (!parsed) return false;
              if (message.thinking?.trim()) {
                return false;
              }
              if (!parsed.actions || parsed.actions.length === 0) return false;
              const blocks: any[] = parsed.contentBlocks ?? [];
              // ASSUMED: message vừa có tool vừa có question chỉ gộp vào section khi mọi question đã được trả lời
              const mixedAnswers = getAnswers(message);
              const hasOpenQuestion = blocks.some(
                (b) =>
                  b.type === 'question' &&
                  b.questions?.length > 0 &&
                  !b.questions.every((q: any) => mixedAnswers?.[q.id] !== undefined),
              );
              if (
                blocks.some(
                  (b) =>
                    !['tool', 'markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type) &&
                    !(
                      b.type === 'question' &&
                      b.questions?.length > 0 &&
                      (hasOpenQuestion || b.questions.every((q: any) => mixedAnswers?.[q.id] !== undefined))
                    ),
                )
              )
                return false;
              const firstTool = blocks.findIndex((b) => b.type === 'tool');
              const lastTool = blocks.map((b) => b.type).lastIndexOf('tool');
              if (blocks.slice(firstTool + 1, lastTool).some((b) => b.type === 'markdown'))
                return false;
              if (parsed.actions.some((a: any) => !isCollapsibleTool(a.type))) {
                leadingDoneByMessage.set(message.id, 0);
                return false;
              }
              const isLastInConversation = messages[messages.length - 1]?.id === message.id;
              const actionStates = parsed.actions.map((action: any, idx: number) => {
                const actionId = `${message.id}-action-${idx}`;
                const hasOutput = !!toolOutputs?.[actionId];
                const clicked = clickedActions.has(actionId);
                return {
                  type: action.type,
                  isError: !!action.isError,
                  hasOutput,
                  clicked,
                  // run_command ở response cuối không gộp để còn thấy output, nút kết thúc và cảnh báo
                  // thao tác file còn chờ duyệt phải hiện để user bấm xác nhận
                  done:
                    !singleLineReviewActions?.[actionId] &&
                    (!isLastInConversation ||
                      hasSensitive(message.id) ||
                      (action.type !== TOOL_REGISTRY.runCommand.id && (hasOutput || clicked))),
                };
              });
              const groupable = actionStates.every((s: any) => !s.isError && s.done);
              let leadingDone = 0;
              while (
                leadingDone < actionStates.length &&
                !actionStates[leadingDone].isError &&
                actionStates[leadingDone].done
              )
                leadingDone++;
              leadingDoneByMessage.set(message.id, isLastInConversation ? leadingDone : 0);
              return groupable && !hasOpenQuestion;
            };

            const getTrailingMarkdown = (messageId: string): string => {
              const blocks: any[] =
                parsedMessages.find((pm) => pm.id === messageId)?.parsed?.contentBlocks ?? [];
              const lastTool = blocks.map((b) => b.type).lastIndexOf('tool');
              return blocks
                .slice(lastTool + 1)
                .filter((b) => b.type === 'markdown')
                .map((b) => b.content)
                .join('\n\n');
            };

            const hasLeadingMarkdown = (messageId: string): boolean => {
              const blocks: any[] =
                parsedMessages.find((pm) => pm.id === messageId)?.parsed?.contentBlocks ?? [];
              const firstTool = blocks.findIndex((b) => b.type === 'tool');
              return blocks.slice(0, Math.max(firstTool, 0)).some((b) => b.type === 'markdown');
            };

            const isIncoming = (m: (typeof visibleMessages)[number]): boolean =>
              m.role === 'user' && !!parseAgentMessage(m.content);
            const ReceiveMessageRenderer = getToolRenderer(TOOL_REGISTRY.receiveMessage.id);
            const renderIncoming = (m: (typeof visibleMessages)[number]): React.ReactNode => {
              const incoming = parseAgentMessage(m.content);
              if (!incoming) return null;
              return (
                <div key={m.id}>
                  <ReceiveMessageRenderer
                    action={{
                      type: TOOL_REGISTRY.receiveMessage.id,
                      params: { from: incoming.from, body: incoming.body, dim: m.isCancelled },
                      rawXml: '',
                    }}
                    actionIndex={0}
                    messageId={m.id}
                    isActionClicked={true}
                    fileStatsMap={{}}
                    onToolClick={() => {}}
                  />
                </div>
              );
            };

            const explainGroup = (m: (typeof visibleMessages)[number], idx: number): string => {
              if (m.role !== 'assistant') return isIncoming(m) ? 'incoming' : 'user';
              const p = parsedMessages.find((pm) => pm.id === m.id)?.parsed;
              if (!p) return 'no-parsed';
              if (m.thinking?.trim()) return 'thinking';
              if (!p.actions || p.actions.length === 0) return 'no-actions';
              const badBlock = (p.contentBlocks ?? []).find(
                (b: any) =>
                  !['tool', 'markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type),
              );
              if (badBlock) return `block-${badBlock.type}`;
              if (p.actions.some((a: any) => a.isError)) return 'error-action';
              return isGroupable(m, idx) ? 'ok' : 'other';
            };
            const dbgStart = Math.max(0, visibleMessages.length - 40);
            const dbgSig = visibleMessages
              .slice(dbgStart)
              .map(
                (m, k) =>
                  `${messageToResponseNumber.get(m.id) ?? '-'}:${explainGroup(m, dbgStart + k)}:L${hasLeadingMarkdown(m.id) ? 1 : 0}T${getTrailingMarkdown(m.id) ? 1 : 0}`,
              )
              .join('|');
            if ((window as any).__zenGroupSig !== dbgSig) {
              (window as any).__zenGroupSig = dbgSig;
              const dbgQuestions = visibleMessages.slice(dbgStart).flatMap((m, k) => {
                const p = parsedMessages.find((pm) => pm.id === m.id)?.parsed;
                if (!p?.contentBlocks?.some((b: any) => b.type === 'question')) return [];
                return [
                  `${messageToResponseNumber.get(m.id) ?? '-'} reason=${explainGroup(m, dbgStart + k)} blocks=${p.contentBlocks.map((b: any) => b.type)} actions=${p.actions?.map((a: any) => a.type)} answered=${Object.keys(m.questionAnswers ?? {}).length} next=${visibleMessages[dbgStart + k + 1]?.role ?? 'end'}`,
                ];
              });
            }

            const splitByMarkdown = (
              m: (typeof visibleMessages)[number],
              index: number,
            ): React.ReactNode[] | null => {
              if (m.role !== 'assistant' || m.thinking?.trim()) return null;
              if (isProcessing && index === visibleMessages.length - 1) return null;
              const parsed = parsedMessages.find((pm) => pm.id === m.id)?.parsed;
              if (!parsed?.actions?.length) return null;
              const blocks: any[] = parsed.contentBlocks ?? [];
              if (
                blocks.some(
                  (b) => !['tool', 'markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type),
                )
              )
                return null;
              const isLast = messages[messages.length - 1]?.id === m.id;
              const settled = parsed.actions.every((action: any, idx: number) => {
                const actionId = `${m.id}-action-${idx}`;
                if (!isCollapsibleTool(action.type) || action.isError) return false;
                if (singleLineReviewActions?.[actionId]) return false;
                if (!isLast || hasSensitive(m.id)) return true;
                if (action.type === TOOL_REGISTRY.runCommand.id) return false;
                return !!toolOutputs?.[actionId] || clickedActions.has(actionId);
              });
              if (!settled) return null;

              const segments: { text: string[]; tools: any[] }[] = [];
              let text: string[] = [];
              blocks.forEach((b) => {
                if (b.type === 'markdown' && b.content.trim()) text.push(b.content);
                if (b.type !== 'tool') return;
                if (text.length || !segments.length) {
                  segments.push({ text, tools: [] });
                  text = [];
                }
                segments[segments.length - 1].tools.push(b);
              });
              if (segments.length < 2) return null;

              const prevUser =
                messages
                  .slice(
                    0,
                    messages.findIndex((x) => x.id === m.id),
                  )
                  .reverse()
                  .find((x) => x.role === 'user') ?? null;
              const number = messageToResponseNumber.get(m.id)!;
              return segments.map((segment, k) => {
                const indexes = new Set(segment.tools.map((b) => b.actionIndex));
                return (
                  <ToolSection
                    key={`tool-section-${m.id}-${k}`}
                    collapseOnMount={hasProcessedRef.current}
                    barProps={
                      k === 0
                        ? {
                            range: {
                              label: `[${number}]`,
                              reqTokens:
                                prevUser?.token_usage ?? prevUser?.usage?.prompt_tokens ?? 0,
                              resTokens: m.usage?.completion_tokens ?? m.token_usage ?? 0,
                            },
                            responseNumber: number,
                            message: m,
                            previousUserMessage: prevUser,
                            onRetryRequest: () => handleRetryRequest(m.id),
                            onRevertConversation,
                            conversationId,
                            canRegenerate,
                          }
                        : undefined
                    }
                    toolTypes={segment.tools.map((b) => parsed.actions[b.actionIndex]?.type)}
                    messageIds={k === 0 ? [m.id] : []}
                    lead={
                      segment.text.length ? (
                        <MarkdownRenderer content={segment.text.join('\n\n')} />
                      ) : null
                    }
                    tail={
                      k === segments.length - 1 && text.length ? (
                        <MarkdownRenderer content={text.join('\n\n')} />
                      ) : null
                    }
                  >
                    {renderOne(m, index, true, (idx) => indexes.has(idx), k > 0)}
                  </ToolSection>
                );
              });
            };

            const nodes: React.ReactNode[] = [];
            let i = 0;
            while (i < visibleMessages.length) {
              // Markdown của message đầu section luôn hiển thị, chỉ tool được collapse
              // tin nhắn đến đứng trước response được gộp vào section của response đó
              let start = i;
              while (start < visibleMessages.length && isIncoming(visibleMessages[start])) start++;
              const firstBlocks: any[] =
                parsedMessages.find((pm) => pm.id === visibleMessages[start]?.id)?.parsed
                  ?.contentBlocks ?? [];
              const firstToolAt = firstBlocks.findIndex((b) => b.type === 'tool');
              const leadMarkdown = firstBlocks
                .slice(0, Math.max(firstToolAt, 0))
                .filter((b) => b.type === 'markdown')
                .map((b) => b.content)
                .join('\n\n');
              let end = start;
              while (
                end < visibleMessages.length &&
                isGroupable(visibleMessages[end], end) &&
                // markdown trước tool chỉ được đứng đầu section; markdown sau tool đi xuống tail
                (end === start || !hasLeadingMarkdown(visibleMessages[end].id))
              ) {
                end++;
                const lastInRun = visibleMessages[end - 1];
                while (end < visibleMessages.length && isIncoming(visibleMessages[end])) end++;
                if (getTrailingMarkdown(lastInRun.id)) break;
              }
              if (end > start) {
                const runFull = visibleMessages.slice(i, end);
                const run = runFull.filter((m) => m.role === 'assistant');
                let tailIdx = end;
                while (
                  visibleMessages[tailIdx]?.role === 'user' &&
                  !visibleMessages[tailIdx].content.includes('## User Message') &&
                  !isIncoming(visibleMessages[tailIdx])
                )
                  tailIdx++;
                const tailCandidate = visibleMessages[tailIdx];
                const tailParsed =
                  tailCandidate?.role === 'assistant' &&
                  !(isProcessing && tailIdx === visibleMessages.length - 1) &&
                  !tailCandidate.thinking?.trim()
                    ? parsedMessages.find((pm) => pm.id === tailCandidate.id)?.parsed
                    : undefined;
                const tailBlocks: any[] = tailParsed?.contentBlocks ?? [];
                const tailMessage =
                  tailParsed &&
                  !(tailParsed.actions?.length > 0) &&
                  tailBlocks.some((b) => b.type === 'markdown') &&
                  tailBlocks.every((b) =>
                    ['markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type),
                  )
                    ? tailCandidate
                    : null;
                const tailMarkdown = tailMessage
                  ? tailBlocks
                      .filter((b) => b.type === 'markdown')
                      .map((b) => b.content)
                      .join('\n\n')
                  : '';
                let afterIdx = tailMessage ? tailIdx + 1 : end;
                const afterIncoming: typeof visibleMessages = [];
                while (afterIdx < visibleMessages.length && isIncoming(visibleMessages[afterIdx])) {
                  afterIncoming.push(visibleMessages[afterIdx]);
                  afterIdx++;
                }
                const endNumber = messageToResponseNumber.get(
                  (tailMessage ?? run[run.length - 1]).id,
                )!;
                const toolTypes = runFull.flatMap((m) =>
                  isAnsweredQuestion(m)
                    ? ['question']
                    : m.role === 'assistant'
                      ? [
                          ...(parsedMessages
                            .find((pm) => pm.id === m.id)
                            ?.parsed?.actions?.map((a: any) => a.type) ?? []),
                          ...((
                            parsedMessages.find((pm) => pm.id === m.id)?.parsed?.contentBlocks ?? []
                          ).some((b: any) => b.type === 'question')
                            ? ['question']
                            : []),
                        ]
                      : [TOOL_REGISTRY.receiveMessage.id],
                );
                toolTypes.push(...afterIncoming.map(() => TOOL_REGISTRY.receiveMessage.id));
                let reqTokens = 0;
                let resTokens = 0;
                [...run, ...(tailMessage ? [tailMessage] : [])].forEach((m) => {
                  const prevUser = messages
                    .slice(
                      0,
                      messages.findIndex((x) => x.id === m.id),
                    )
                    .reverse()
                    .find((x) => x.role === 'user');
                  reqTokens += prevUser?.token_usage ?? prevUser?.usage?.prompt_tokens ?? 0;
                  resTokens += m.usage?.completion_tokens ?? m.token_usage ?? 0;
                });
                // ASSUMED: Raw/Revert/Retry của section áp dụng cho response cuối đoạn
                const last = run[run.length - 1];
                const lastNumber = messageToResponseNumber.get(last.id)!;
                nodes.push(
                  <ToolSection
                    key={`tool-section-${run[0].id}`}
                    collapseOnMount={hasProcessedRef.current}
                    barProps={{
                      range: {
                        label:
                          run.length > 1 || tailMessage
                            ? `[${messageToResponseNumber.get(run[0].id)}] -> [${endNumber}]`
                            : `[${lastNumber}]`,
                        reqTokens,
                        resTokens,
                      },
                      responseNumber: lastNumber,
                      message: last,
                      previousUserMessage:
                        messages
                          .slice(
                            0,
                            messages.findIndex((m) => m.id === last.id),
                          )
                          .reverse()
                          .find((m) => m.role === 'user') ?? null,
                      onRetryRequest: () => handleRetryRequest(last.id),
                      onRevertConversation,
                      conversationId,
                      canRegenerate,
                    }}
                    toolTypes={toolTypes}
                    messageIds={run.map((m) => m.id)}
                    tail={
                      getTrailingMarkdown(last.id) || tailMarkdown ? (
                        <MarkdownRenderer
                          content={[getTrailingMarkdown(last.id), tailMarkdown]
                            .filter(Boolean)
                            .join('\n\n')}
                        />
                      ) : null
                    }
                    lead={leadMarkdown ? <MarkdownRenderer content={leadMarkdown} /> : null}
                  >
                    {runFull.map((m, k) =>
                      isAnsweredQuestion(m)
                        ? renderQuestionRow(m, i + k)
                        : m.role === 'assistant'
                          ? renderOne(m, i + k, true)
                          : renderIncoming(m),
                    )}
                    {tailMessage && showMetadataBar && (
                      <div>
                        <MessageBar
                          responseNumber={endNumber}
                          message={tailMessage}
                          previousUserMessage={
                            messages
                              .slice(
                                0,
                                messages.findIndex((m) => m.id === tailMessage.id),
                              )
                              .reverse()
                              .find((m) => m.role === 'user') ?? null
                          }
                          onRetryRequest={() => handleRetryRequest(tailMessage.id)}
                          onRevertConversation={onRevertConversation}
                          conversationId={conversationId}
                          canRegenerate={canRegenerate}
                        />
                      </div>
                    )}
                    {afterIncoming.map((m) => renderIncoming(m))}
                  </ToolSection>,
                );

                const nextAfter = visibleMessages[afterIdx];
                if (
                  afterIncoming.length > 0 ||
                  runFull.length > run.length ||
                  nextAfter?.role === 'user'
                ) {
                  const dbgRow = `run=[${messageToResponseNumber.get(run[0].id)}..${messageToResponseNumber.get(run[run.length - 1].id)}] tail=${tailMessage ? messageToResponseNumber.get(tailMessage.id) : '-'} runIncoming=${runFull.length - run.length} afterIncoming=${afterIncoming.length} next=${nextAfter ? `${nextAfter.role}|UM:${nextAfter.content.includes('## User Message') ? 1 : 0}|AM:${nextAfter.content.includes('<agent-message') ? 1 : 0}|P:${parseAgentMessage(nextAfter.content) ? 1 : 0}` : 'end'}`;
                  const dbgWin = window as any;
                  dbgWin.__zenSecRows = dbgWin.__zenSecRows || {};
                  if (dbgWin.__zenSecRows[run[0].id] !== dbgRow) {
                    dbgWin.__zenSecRows[run[0].id] = dbgRow;
                  }
                }

                i = afterIdx;
              } else {
                const partialMsg = visibleMessages[i];
                const partialActions: any[] =
                  parsedMessages.find((pm) => pm.id === partialMsg.id)?.parsed?.actions ?? [];
                const doneCount = leadingDoneByMessage.get(partialMsg.id) ?? 0;
                const partialHasQuestion = (
                  parsedMessages.find((pm) => pm.id === partialMsg.id)?.parsed?.contentBlocks ?? []
                ).some((b: any) => b.type === 'question');
                if (doneCount > 0 && (doneCount < partialActions.length || partialHasQuestion)) {
                  const partialPrevUser =
                    messages
                      .slice(
                        0,
                        messages.findIndex((m) => m.id === partialMsg.id),
                      )
                      .reverse()
                      .find((m) => m.role === 'user') ?? null;
                  const partialNumber = messageToResponseNumber.get(partialMsg.id)!;
                  nodes.push(
                    <ToolSection
                      key={`tool-section-${partialMsg.id}`}
                      collapseOnMount={hasProcessedRef.current}
                      barProps={{
                        range: {
                          label: `[${partialNumber}]`,
                          reqTokens:
                            partialPrevUser?.token_usage ??
                            partialPrevUser?.usage?.prompt_tokens ??
                            0,
                          resTokens:
                            partialMsg.usage?.completion_tokens ?? partialMsg.token_usage ?? 0,
                        },
                        responseNumber: partialNumber,
                        message: partialMsg,
                        previousUserMessage: partialPrevUser,
                        onRetryRequest: () => handleRetryRequest(partialMsg.id),
                        onRevertConversation,
                        conversationId,
                        canRegenerate,
                      }}
                      toolTypes={partialActions.slice(0, doneCount).map((a: any) => a.type)}
                      messageIds={[partialMsg.id]}
                      lead={leadMarkdown ? <MarkdownRenderer content={leadMarkdown} /> : null}
                      tail={renderOne(partialMsg, i, true, (idx) => idx >= doneCount, true)}
                    >
                      {renderOne(partialMsg, i, true, (idx) => idx < doneCount)}
                    </ToolSection>,
                  );
                } else if (isIncoming(partialMsg)) {
                  nodes.push(
                    <ToolSection
                      key={`tool-section-${partialMsg.id}`}
                      toolTypes={[TOOL_REGISTRY.receiveMessage.id]}
                      messageIds={[partialMsg.id]}
                    >
                      {renderIncoming(partialMsg)}
                    </ToolSection>,
                  );
                } else {
                  nodes.push(splitByMarkdown(partialMsg, i) ?? renderOne(partialMsg, i));
                }
                i++;
              }
            }
            // gộp các section đứng liền nhau khi không có text chen giữa
            type SectionProps = React.ComponentProps<typeof ToolSection>;
            const merged: React.ReactNode[] = [];
            nodes.flat().forEach((node) => {
              const prev = merged[merged.length - 1];
              if (
                !React.isValidElement<SectionProps>(node) ||
                !React.isValidElement<SectionProps>(prev) ||
                node.type !== ToolSection ||
                prev.type !== ToolSection ||
                prev.props.tail ||
                node.props.lead
              ) {
                merged.push(node);
                return;
              }
              const a = prev.props.barProps;
              const b = node.props.barProps;
              let barProps = b ?? a;
              if (a?.range && b?.range) {
                const first = a.range.label.split(' -> ')[0];
                const last = b.range.label.split(' -> ').pop()!;
                barProps = {
                  ...b,
                  range: {
                    label: first === last ? first : `${first} -> ${last}`,
                    reqTokens: a.range.reqTokens + b.range.reqTokens,
                    resTokens: a.range.resTokens + b.range.resTokens,
                  },
                };
              }
              merged[merged.length - 1] = React.cloneElement(prev, {
                barProps,
                toolTypes: [...prev.props.toolTypes, ...node.props.toolTypes],
                messageIds: [...prev.props.messageIds, ...node.props.messageIds],
                tail: node.props.tail,
                children: (
                  <>
                    {prev.props.children}
                    <React.Fragment key={node.key}>{node.props.children}</React.Fragment>
                  </>
                ),
              });
            });
            const dbgMergeSig = `${nodes.flat().length}>${merged.length}`;
            if ((window as any).__zenMergeSig !== dbgMergeSig) {
              (window as any).__zenMergeSig = dbgMergeSig;
            }
            return merged;
          })()}

          {(() => {
            return null;
          })()}

          {isProcessing && requestStartTimeRef.current && (
            <WaitingIndicator
              startTime={requestStartTimeRef.current}
              isGenerating={hasStreamingContent}
            />
          )}

          <QueuedMessages agentId={workflowAgentId} />

          <OtherAgentsActivity currentAgentId={workflowAgentId} />

          <div ref={messagesEndRef} />

          <RetryConfirmDrawer
            open={pendingRetryId !== null}
            onCancel={() => handleRetryRequest(null)}
            onConfirm={() => {
              if (pendingRetryId) retryRequest(pendingRetryId);
              handleRetryRequest(null);
            }}
          />

          <style>{`
        .chat-body-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
        .chat-body-scroll::-webkit-scrollbar-track { background: transparent; }
        .chat-body-scroll::-webkit-scrollbar-thumb {
          background: var(--vscode-scrollbarSlider-background, rgba(128, 128, 128, 0.4));
          border-radius: 4px;
        }
        .chat-body-scroll::-webkit-scrollbar-thumb:hover {
          background: var(--vscode-scrollbarSlider-hoverBackground, rgba(128, 128, 128, 0.6));
        }
        .chat-body-scroll { scrollbar-width: thin; }
      `}</style>
        </div>
      )}
    </div>
  );
};

// P0-03 FIX: Remove custom comparator — it omitted onEditRequest, onRegenerateRequest, onRevertConversation
// Use default React.memo shallow comparison
const ChatBody = React.memo(ChatBodyInternal);

export default ChatBody;
