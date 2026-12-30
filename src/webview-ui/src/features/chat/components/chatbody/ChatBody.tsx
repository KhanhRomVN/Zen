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
import { ReceiveMessageRow } from "../../agents/agent.registry";
import React, { useRef, useEffect, useMemo, useState } from "react";

// ── Services & Contexts ──

import { useSettings } from "@/context/SettingsContext";
import MessageBar from "./MessageBar";

// ── Hooks ──
import { useCollapseSections } from "../../hooks/ui/useCollapseSections";
import { useToolActions } from "../../hooks/tools/useToolActions";
import { useSlowTools } from "../../hooks/tools/useSlowTools";
import { useScrollBehavior } from "../../hooks/ui/useScrollBehavior";
import { useMessageActions } from "../../hooks/messages/useMessageActions";

// ── Components
import SearchBar from "./searchbar/SearchBar";
import ToolGroupSection from "./toolgroupsection/ToolGroupSection";

import { parseAgentMessage } from "../../utils/agent_message.util";

import WaitingIndicator from "./waitingindicator/WaitingIndicator";
import OtherAgentsActivity from "./otheragentsactivity/OtherAgentsActivity";
import QueuedMessages from "./queuedmessages/QueuedMessages";
import RetryConfirmDrawer from "../RetryConfirmDrawer";
import DeleteAgentRequestDrawer from "../DeleteAgentRequestDrawer";
// ── Types ─
import { ChatBodyProps } from "../../types/chat/chat-body.types";

import { buildChatLayout } from "./chat-layout.service";
import { createMessageRenderers } from "./message-renderers";
import { createMarkdownSplitter } from "./markdown-splitter";
import { buildGroupNodes } from "./group-nodes";

// ─── Component ─────────────────────────────────────────────────────────
const ChatBodySkeleton: React.FC = () => {
  // ── Render ──
  return (
    <div
      className="chat-body-skeleton-scroll"
      style={{
        flex: 1,
        overflowY: "hidden",
        overflowX: "hidden",
        padding: "var(--spacing-lg)",
        paddingLeft: "12px",
        backgroundColor: "var(--secondary-bg)",
        paddingBottom: "200px",
        display: "flex",
        flexDirection: "column",
        gap: "var(--spacing-md)",
        fontSize: "14px",
      }}
    >
      {/* User Message Skeleton */}
      {[1, 2, 3, 4, 5].map((i) => (
        <React.Fragment key={i}>
          {/* User Message */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              animation: "skeleton-pulse 1.5s ease-in-out infinite",
              animationDelay: `${i * 0.1}s`,
            }}
          >
            <div
              style={{
                height: "60px",
                backgroundColor:
                  "var(--vscode-input-background, rgba(255,255,255,0.05))",
                borderRadius: "8px",
                border:
                  "1px solid var(--vscode-widget-border, rgba(128,128,128,0.2))",
              }}
            />
          </div>

          {/* Assistant Message */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              animation: "skeleton-pulse 1.5s ease-in-out infinite",
              animationDelay: `${i * 0.1 + 0.15}s`,
            }}
          >
            {/* Message Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div
                style={{
                  width: "80px",
                  height: "16px",
                  backgroundColor:
                    "var(--vscode-input-background, rgba(255,255,255,0.05))",
                  borderRadius: "4px",
                }}
              />
              <div
                style={{
                  width: "120px",
                  height: "16px",
                  backgroundColor:
                    "var(--vscode-input-background, rgba(255,255,255,0.05))",
                  borderRadius: "4px",
                }}
              />
            </div>

            {/* Message Content Lines */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                padding: "12px",
                backgroundColor:
                  "var(--vscode-editor-background, rgba(0,0,0,0.2))",
                borderRadius: "8px",
                border:
                  "1px solid var(--vscode-widget-border, rgba(128,128,128,0.15))",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: "14px",
                  backgroundColor:
                    "var(--vscode-input-background, rgba(255,255,255,0.05))",
                  borderRadius: "4px",
                }}
              />
              <div
                style={{
                  width: "95%",
                  height: "14px",
                  backgroundColor:
                    "var(--vscode-input-background, rgba(255,255,255,0.05))",
                  borderRadius: "4px",
                }}
              />
              <div
                style={{
                  width: "85%",
                  height: "14px",
                  backgroundColor:
                    "var(--vscode-input-background, rgba(255,255,255,0.05))",
                  borderRadius: "4px",
                }}
              />
              <div
                style={{
                  width: "90%",
                  height: "14px",
                  backgroundColor:
                    "var(--vscode-input-background, rgba(255,255,255,0.05))",
                  borderRadius: "4px",
                }}
              />
            </div>

            {/* Tool Action Skeleton */}
            {i === 2 && (
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  padding: "12px",
                  backgroundColor:
                    "var(--vscode-editor-background, rgba(0,0,0,0.2))",
                  borderRadius: "8px",
                  border:
                    "1px solid var(--vscode-widget-border, rgba(128,128,128,0.15))",
                }}
              >
                <div
                  style={{
                    width: "24px",
                    height: "24px",
                    backgroundColor:
                      "var(--vscode-input-background, rgba(255,255,255,0.05))",
                    borderRadius: "4px",
                  }}
                />
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <div
                    style={{
                      width: "150px",
                      height: "14px",
                      backgroundColor:
                        "var(--vscode-input-background, rgba(255,255,255,0.05))",
                      borderRadius: "4px",
                    }}
                  />
                  <div
                    style={{
                      width: "80%",
                      height: "12px",
                      backgroundColor:
                        "var(--vscode-input-background, rgba(255,255,255,0.05))",
                      borderRadius: "4px",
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

const ChatBodyInternal: React.FC<ChatBodyProps> = ({
  messages,
  isProcessing,
  onSendToolRequest,
  onSendMessage,
  toolOutputs,
  conversationId,
  onSelectOption,
  isRestored = false,
  onRevertConversation,
  onAutoScrollPausedChange,
  scrollToBottomRef,
  isSearchOpen = false,
  searchQuery = "",
  onSearchQueryChange,
  onCloseSearch,
  onBackToHome,
  isLoadingConversation = false,
  canRegenerate = true,
  workflowAgentId,
}: ChatBodyProps) => {
  const hasStreamingContent =
    !!messages[messages.length - 1]?.hasReceivedContent;
  const { showMetadataBar } = useSettings();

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
  const {
    dispatchedActionIds,
    handleToolClick,
    failedActions,
    rejectedActions,
  } = useToolActions({
    onSendToolRequest,
    parsedMessages,
    isProcessing,
    isRestored,
    conversationId: conversationId ?? null, // P0-06: Pass conversationId for reset tracking
  });
  const slowToolIndexes = useSlowTools(
    parsedMessages,
    toolOutputs,
    failedActions,
    rejectedActions,
    isRestored,
  );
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
          (!msg.uiHidden ||
            (msg.role === "user" && !!parseAgentMessage(msg.content))) &&
          !msg.isCancelled,
      ),
    [messages],
  );


  const lastAssistantIndex = useMemo(() => {
    for (let i = visibleMessages.length - 1; i >= 0; i--) {
      if (visibleMessages[i].role === "assistant") return i;
    }
    return -1;
  }, [visibleMessages]);

  return (
    <div
      ref={bodyRef}
      className="chat-body-scroll"
      style={{
        flex: 1,
        overflowY: "auto",
        overflowX: "hidden",
        padding: "var(--spacing-lg)",
        paddingLeft: "24px",
        backgroundColor: "var(--secondary-bg)",
        paddingBottom:
          visibleMessages.length > 0 ? "200px" : "var(--spacing-lg)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--spacing-md)",
        fontSize: "14px",
        position: "relative",
      }}
    >
      {isLoadingConversation ? (
        <ChatBodySkeleton />
      ) : (
        <div
          className="chat-body-inner"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 0,
            width: "100%",
            maxWidth: 900,
            margin: "0 auto",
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
            const {
              messageToResponseNumber,
              messageById,
              previousUserById,
              nextUserById,
              getAnswers,
              getTrailingMarkdown,
              hasLeadingMarkdown,
              isIncoming,
            } = buildChatLayout(messages);

            const { renderOne, renderQuestionRow, renderIncoming } =
              createMessageRenderers({
                messages,
                visibleMessages,
                isProcessing,
                messageById,
                messageToResponseNumber,
                previousUserById,
                nextUserById,
                getAnswers,
                collapsedSections,
                toggleCollapse,
                dispatchedActionIds,
                rejectedActions,
                handleToolClick,
                lastAssistantIndex,
                toolOutputs,
                conversationId,
                isRestored,
                onSendMessage,
                onSelectOption,
                onRevertConversation,
                handleRegenerateRequest,
                handleEditRequest,
                onBackToHome,
                handleRetryRequest,
                canRegenerate,
                showMetadataBar,
              });
            // tool đã ghim bên ngoài thì không render lại trong ToolGroupSection
            const renderInGroup: typeof renderOne = (message, index, inSection, filter, skip) => {
              if (
                !inSection ||
                isProcessing ||
                !slowToolIndexes.size ||
                message.id !== messages[messages.length - 1]?.id
              ) {
                return renderOne(message, index, inSection, filter, skip);
              }
              return renderOne(
                message,
                index,
                true,
                (idx) => !slowToolIndexes.has(idx) && (!filter || filter(idx)),
                skip,
              );
            };
            const splitByMarkdown = createMarkdownSplitter({
              messages,
              visibleMessages,
              isProcessing,
              messageById,
              previousUserById,
              messageToResponseNumber,
              handleRetryRequest,
              onRevertConversation,
              conversationId,
              canRegenerate,
              renderOne: renderInGroup,
            });

            const nodes = buildGroupNodes({
              messages,
              visibleMessages,
              isProcessing,
              messageById,
              previousUserById,
              messageToResponseNumber,
              getAnswers,
              getTrailingMarkdown,
              hasLeadingMarkdown,
              isIncoming,
              handleRetryRequest,
              onRevertConversation,
              conversationId,
              canRegenerate,
              renderOne: renderInGroup,
              renderQuestionRow,
              renderIncoming,
              splitByMarkdown,
              showMetadataBar,
            });
            // gộp các section đứng liền nhau khi không có text chen giữa
            type SectionProps = React.ComponentProps<typeof ToolGroupSection>;
            const merged: React.ReactNode[] = [];
            nodes.flat().forEach((node) => {
              const prev = merged[merged.length - 1];
              if (
                !React.isValidElement<SectionProps>(node) ||
                !React.isValidElement<SectionProps>(prev) ||
                node.type !== ToolGroupSection ||
                prev.type !== ToolGroupSection ||
                prev.props.tail ||
                node.props.lead
              ) {
                const isSection = (n: React.ReactNode) =>
                  React.isValidElement(n) && n.type === ToolGroupSection;
                if (isSection(prev) || isSection(node)) {
                  // Có thể xóa dòng này nếu chắc chắn không còn cần nữa
                  console.debug("[ToolMerge] not merged", {
                    prevKey: React.isValidElement(prev) ? prev.key : null,
                    nodeKey: React.isValidElement(node) ? node.key : null,
                    prevHasTail: React.isValidElement<SectionProps>(prev) && !!prev.props.tail,
                    nodeHasLead: React.isValidElement<SectionProps>(node) && !!node.props.lead,
                  });
                }
                merged.push(node);
                return;
              }
              const a = prev.props.barProps;
              const b = node.props.barProps;
              let barProps = b ?? a;
              if (a?.range && b?.range) {
                const first = a.range.label.split(" -> ")[0];
                const last = b.range.label.split(" -> ").pop()!;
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
                tail: node.props.tail,
                children: (
                  <>
                    {prev.props.children}
                    <React.Fragment key={node.key}>
                      {node.props.children}
                    </React.Fragment>
                  </>
                ),
              });
            });
            const lastVisibleIndex = visibleMessages.length - 1;
            const lastVisible = visibleMessages[lastVisibleIndex];
            if (
              slowToolIndexes.size &&
              lastVisible?.id === messages[messages.length - 1]?.id
            ) {
              merged.push(
                <div key="slow-tools">
                  {renderOne(
                    lastVisible,
                    lastVisibleIndex,
                    true,
                    (idx) => slowToolIndexes.has(idx),
                    true,
                  )}
                </div>,
              );
            }
            return merged;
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

          <DeleteAgentRequestDrawer />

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

const ChatBody = React.memo(ChatBodyInternal);

export default ChatBody;
