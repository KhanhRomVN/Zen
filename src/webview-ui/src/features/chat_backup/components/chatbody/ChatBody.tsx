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
import { TOOL_REGISTRY } from "@/features/chat/tools/tool.registry";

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
    () => messages.filter((msg) => !msg.uiHidden && !msg.isCancelled),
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
                  message={message}
                  parsedContent={
                    inSection
                      ? {
                          ...parsedMessage.parsed,
                          contentBlocks: parsedMessage.parsed.contentBlocks.filter(
                            (b: any) =>
                              b.type === 'tool' && (!actionFilter || actionFilter(b.actionIndex)),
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
            const isAnsweredQuestion = (m: (typeof visibleMessages)[number]): boolean => {
              if (m.role !== 'assistant') return false;
              const blocks: any[] =
                parsedMessages.find((pm) => pm.id === m.id)?.parsed?.contentBlocks ?? [];
              const questions = blocks.filter((b) => b.type === 'question');
              return (
                questions.length > 0 &&
                blocks.every((b) => ['question', TOOL_REGISTRY.conversationTitle.id].includes(b.type)) &&
                questions.every(
                  (b) =>
                    b.questions?.length > 0 &&
                    b.questions.every((q: any) => m.questionAnswers?.[q.id] !== undefined),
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
              if (message.thinking?.trim()) return false;
              if (!parsed.actions || parsed.actions.length === 0) return false;
              const blocks: any[] = parsed.contentBlocks ?? [];
              if (blocks.some((b) => !['tool', 'markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type)))
                return false;
              // markdown giữa các tool không hiển thị được trong section nên không gộp; markdown sau tool cuối được đưa xuống tail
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
                  done: !isLastInConversation || hasSensitive(message.id) || hasOutput || clicked,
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
              return groupable;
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
                (b: any) => !['tool', 'markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type),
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
              // Debug log - có thể xóa sau khi fix
              console.debug('[ToolGroup]', dbgSig);
              const dbgQuestions = visibleMessages.slice(dbgStart).flatMap((m, k) => {
                const p = parsedMessages.find((pm) => pm.id === m.id)?.parsed;
                if (!p?.contentBlocks?.some((b: any) => b.type === 'question')) return [];
                return [
                  `${messageToResponseNumber.get(m.id) ?? '-'} reason=${explainGroup(m, dbgStart + k)} blocks=${p.contentBlocks.map((b: any) => b.type)} actions=${p.actions?.map((a: any) => a.type)} answered=${Object.keys(m.questionAnswers ?? {}).length} next=${visibleMessages[dbgStart + k + 1]?.role ?? 'end'}`,
                ];
              });
              // Debug log - có thể xóa sau khi fix
              console.debug('[ToolGroup] question', dbgQuestions.join(' || '));
            }

            const nodes: React.ReactNode[] = [];
            let i = 0;
            while (i < visibleMessages.length) {
              // Markdown của message đầu section luôn hiển thị, chỉ tool được collapse
              const firstBlocks: any[] =
                parsedMessages.find((pm) => pm.id === visibleMessages[i].id)?.parsed
                  ?.contentBlocks ?? [];
              const firstToolAt = firstBlocks.findIndex((b) => b.type === 'tool');
              const leadMarkdown = firstBlocks
                .slice(0, Math.max(firstToolAt, 0))
                .filter((b) => b.type === 'markdown')
                .map((b) => b.content)
                .join('\n\n');
              let end = i;
              while (
                end < visibleMessages.length &&
                isGroupable(visibleMessages[end], end) &&
                // markdown trước tool chỉ được đứng đầu section; markdown sau tool đi xuống tail
                (end === i || !hasLeadingMarkdown(visibleMessages[end].id))
              ) {
                end++;
                const lastInRun = visibleMessages[end - 1];
                while (end < visibleMessages.length && isIncoming(visibleMessages[end])) end++;
                if (getTrailingMarkdown(lastInRun.id)) break;
              }
              if (end > i) {
                const runFull = visibleMessages.slice(i, end);
                const run = runFull.filter((m) => m.role === 'assistant');
                let tailIdx = end;
                while (
                  visibleMessages[tailIdx]?.role === 'user' &&
                  !visibleMessages[tailIdx].content.includes('## User Message')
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
                  tailBlocks.every((b) => ['markdown', TOOL_REGISTRY.conversationTitle.id].includes(b.type))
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
                      ? (parsedMessages
                          .find((pm) => pm.id === m.id)
                          ?.parsed?.actions?.map((a: any) => a.type) ?? [])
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
                    // Debug log - có thể xóa sau khi fix
                    console.debug('[ToolGroup]', dbgRow);
                  }
                }

                i = afterIdx;
              } else {
                const partialMsg = visibleMessages[i];
                const partialActions: any[] =
                  parsedMessages.find((pm) => pm.id === partialMsg.id)?.parsed?.actions ?? [];
                const doneCount = leadingDoneByMessage.get(partialMsg.id) ?? 0;
                if (doneCount > 0 && doneCount < partialActions.length) {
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
                  nodes.push(renderOne(partialMsg, i));
                }
                i++;
              }
            }
            return nodes;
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

// PERF: React.memo with custom comparator to prevent re-renders when parent
// (ChatPanel) re-renders due to unrelated state changes (e.g., useBrowserSession polling).
const ChatBody = React.memo(ChatBodyInternal, (prevProps, nextProps) => {
  return (
    prevProps.messages === nextProps.messages &&
    prevProps.isProcessing === nextProps.isProcessing &&
    prevProps.isContinuing === nextProps.isContinuing &&
    prevProps.executionState === nextProps.executionState &&
    prevProps.toolOutputs === nextProps.toolOutputs &&
    prevProps.terminalStatus === nextProps.terminalStatus &&
    prevProps.conversationId === nextProps.conversationId &&
    prevProps.workflowAgentId === nextProps.workflowAgentId &&
    prevProps.isRestored === nextProps.isRestored &&
    prevProps.isSearchOpen === nextProps.isSearchOpen &&
    prevProps.searchQuery === nextProps.searchQuery &&
    prevProps.isLoadingConversation === nextProps.isLoadingConversation &&

    prevProps.singleLineReviewActions === nextProps.singleLineReviewActions &&
    prevProps.canRegenerate === nextProps.canRegenerate &&
    // [FIX] Ensure dangerousCommands triggers re-render
    prevProps.dangerousCommands === nextProps.dangerousCommands
  );
});

export default ChatBody;
