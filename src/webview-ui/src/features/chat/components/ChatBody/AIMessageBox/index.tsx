import React from "react";

// CONSTANTS
import {
  EXECUTION_STATUS,
  TOOL_ACTION_TYPES,
  TERMINAL_STATUS,
  type TerminalStatus,
} from "@/features/chat/constants/constants";

// TYPES
import { Message, Question } from "@/features/chat/types/message";
import { ParsedResponse } from "@/features/chat/services/ResponseParser";
import { GroupType } from "@/features/chat/types/renderer-types";

// COMPONENTS
import TagRouter from "./TagRouter";
import ResponseMetadataBar from "./ResponseMetadataBar";
import ThinkingBlock from "./blocks/thinking/ThinkingBlock";
import StreamingTextBlock from "./blocks/streaming_text/StreamingTextBlock";


// CONTEXT
import { useSettings } from "@/context/SettingsContext";

// STYLES
import "./blocks/run_command/TerminalBlock.css";
import "../../../../../components/MarkdownBlock/MarkdownBlock.css";

interface AIMessageBoxProps {
  message: Message;
  parsedContent: ParsedResponse;
  clickedActions: Set<string>;
  failedActions?: Set<string>;
  rejectedActions?: Set<string>;
  onToolClick: (
    action: any,
    message: Message,
    index: number,
    type: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
  ) => void;
  executionState?: {
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  };
  isLastMessage?: boolean;
  hasNextAssistantMessage?: boolean;
  isRestored?: boolean;
  toolOutputs?: Record<string, { output: string; isError: boolean }>;
  terminalStatus?: Record<string, TerminalStatus>;
  nextUserMessage?: Message;
  allMessages?: Message[];
  conversationId?: string;
  previousAssistantMessage?: Message;
  isGenerating?: boolean;
  onSendMessage?: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
  ) => void;
  onSelectOption?: (messageId: string, option: string) => void;
  singleLineReviewActions?: Record<
    string,
    { action: any; actionId: string; messageId: string }
  >;
  onConfirmSingleLineAction?: (actionId: string) => void;
  onRejectSingleLineAction?: (actionId: string) => void;
  onGitConfirm?: (items: any[]) => void;
  onGitCancel?: () => void;
  gitStatusItems?: any[];
  gitStatusBranch?: string;
  isGitProcessing?: boolean;
  isGitStatusVisible?: boolean;
  onBackToHome?: (summary: string) => void;
  responseNumber?: number | null;
  onRetryRequest?: (messageId: string) => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  /** Whether the current provider supports regenerate/revert mechanism */
  canRegenerate?: boolean;
  /** Dangerous command warnings keyed by actionId */
  dangerousCommands?: Record<
    string,
    {
      actionId: string;
      commandText: string;
      folderPath?: string;
      reason: string;
    }
  >;
  onProceedDangerousCommand?: (actionId: string) => void;
  onCancelDangerousCommand?: (actionId: string) => void;
}

const AIMessageBoxInternal: React.FC<AIMessageBoxProps> = ({
  message,
  parsedContent,
  clickedActions,
  failedActions,
  rejectedActions,
  onToolClick,
  executionState,
  isLastMessage,
  hasNextAssistantMessage = false,
  isRestored = false,
  toolOutputs,
  terminalStatus,
  nextUserMessage,
  allMessages,
  conversationId,
  previousAssistantMessage,
  isGenerating,
  onSendMessage,
  onSelectOption,
  singleLineReviewActions,
  onConfirmSingleLineAction,
  onRejectSingleLineAction,
  onGitConfirm,
  onGitCancel,
  gitStatusItems,
  gitStatusBranch,
  isGitProcessing,
  isGitStatusVisible = true,
  onBackToHome,
  responseNumber,
  onRetryRequest,
  onRevertConversation,
  canRegenerate = true,
  dangerousCommands,
  onProceedDangerousCommand,
  onCancelDangerousCommand,
}) => {
  // Track render count for this specific message
  const renderCountRef = React.useRef(0);
  renderCountRef.current++;

  // Tắt trong Settings → ẩn ResponseMetadataBar (kéo theo nút Retry/Revert)
  const { showMetadataBar } = useSettings();
  const streamingThinking = isGenerating ? message.thinking || "" : "";

  //   Cache previousUserMessage lookup. Only recompute when the message
  // list length changes or the current message id changes (not on every render
  // where allMessages is a new array reference with same content).
  const prevUserMsgCacheRef = React.useRef<{
    allMessagesLength: number;
    messageId: string;
    result: Message | null;
  } | null>(null);

  const previousUserMessage = React.useMemo((): Message | null => {
    const startTime = performance.now();

    if (!allMessages || !message) return null;

    // Use cached result if messages array hasn't changed structurally
    const cache = prevUserMsgCacheRef.current;
    if (
      cache &&
      cache.allMessagesLength === allMessages.length &&
      cache.messageId === message.id
    ) {
      return cache.result;
    }

    const msgIndex = allMessages.findIndex((m) => m.id === message.id);
    let result: Message | null = null;
    if (msgIndex > 0) {
      for (let i = msgIndex - 1; i >= 0; i--) {
        if (allMessages[i].role === "user") {
          result = allMessages[i];
          break;
        }
      }
    }

    // Update cache
    prevUserMsgCacheRef.current = {
      allMessagesLength: allMessages.length,
      messageId: message.id,
      result,
    };

    return result;
  }, [allMessages, message, responseNumber]);

  //   Cache knownFilePaths computation. This scans all messages for file paths
  // using regex — expensive O(n*m) operation. Only recompute when the number of
  // messages changes (new message added), not on every render during streaming.
  const knownFilePathsCacheRef = React.useRef<{
    allMessagesLength: number;
    lastMessageId: string;
    map: Map<string, string>;
  } | null>(null);

  const knownFilePaths = React.useMemo((): Map<string, string> => {
    const _startTime = performance.now();

    if (!allMessages) return new Map();

    // Use cached result if messages array hasn't changed structurally
    const lastMsg = allMessages[allMessages.length - 1];
    const cache = knownFilePathsCacheRef.current;
    if (
      cache &&
      cache.allMessagesLength === allMessages.length &&
      cache.lastMessageId === lastMsg?.id
    ) {
      return cache.map;
    }

    const map = new Map<string, string>();
    const filePathRegex = /(?:^|\s)([\/~][\w\-\.\/]+\.\w+)(?:\s|$)/g;
    let totalMatches = 0;

    allMessages.forEach((msg, msgIndex) => {
      if (!msg.content) return;
      const msgStartTime = performance.now();
      const matches = msg.content.matchAll(filePathRegex);
      let matchCount = 0;
      for (const match of matches) {
        matchCount++;
        totalMatches++;
        const fullPath = match[1];
        const basename = fullPath.split("/").pop();
        if (basename) {
          map.set(basename, fullPath);
        }
      }
    });

    // Update cache
    knownFilePathsCacheRef.current = {
      allMessagesLength: allMessages.length,
      lastMessageId: lastMsg?.id,
      map,
    };

    return map;
  }, [allMessages, responseNumber]);

  return (
    <div
      className={`assistant-message-container ${message.isError ? "is-error" : ""} ${
        hasNextAssistantMessage === false && message.role === "assistant"
          ? "is-last-assistant"
          : ""
      }`}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0px",
        marginBottom: "4px",
        paddingLeft: "0px",
        position: "relative",
        opacity: message.isCancelled ? 0.4 : 1,
        filter: message.isCancelled ? "grayscale(1) blur(0.5px)" : "none",
        pointerEvents: message.isCancelled ? "none" : "auto",
        transition: "all 0.3s ease",
        backgroundColor: "transparent",
        borderRadius: "var(--border-radius)",
        border: "none",
        padding: "0px",
      }}
    >
      {(() => {
        const groups: GroupType[] = [];

        if (
          responseNumber !== null &&
          responseNumber !== undefined &&
          !message.isError
        ) {
          groups.push({
            type: "response_number",
            content: `[${responseNumber}]`,
            key: "response-number",
          });
        }

        const isCommitMessage =
          message.content?.includes("[COMMIT_MESSAGE_REQUEST]") ||
          message.content?.includes("<commit_message>");

        let currentToolGroup: { action: any; index: number }[] = [];
        const blocks = parsedContent.contentBlocks || [];

        if (isGenerating && blocks.length === 0 && streamingThinking) {
          groups.push({
            type: "thinking",
            content: streamingThinking,
            key: "thinking-streaming",
          });
        }

        if (isGenerating && blocks.length === 0) {
          groups.push({
            type: "streaming_text",
            key: "streaming-text",
          });
        }

        const flushTools = () => {
          if (currentToolGroup.length > 0) {
            const firstIndex = currentToolGroup[0].index;
            groups.push({
              type: "tools",
              items: [...currentToolGroup],
              key: `tools-${firstIndex}`,
            });
            currentToolGroup = [];
          }
        };

        if (message.isError) {
          groups.push({
            type: "error",
            content: message.content,
            key: "error-block",
          });
        } else if (parsedContent.onlyThinkingDetected) {
          // 🛡️ FALLBACK: Response chỉ có thinking, hiển thị warning
          groups.push({
            type: "warning" as any,
            label: "WARNING",
            message:
              "Response contains only internal reasoning (thinking blocks) with no visible content or actions. The AI may need to continue or regenerate the response.",
            key: "only-thinking-warning",
          });
        } else if (blocks.length > 0) {
          blocks.forEach((block, idx) => {
            if (block.type === "tool") {
              const actionIndex = parsedContent.actions.indexOf(block.action);
              const toolAction = {
                action: block.action,
                index: actionIndex !== -1 ? actionIndex : idx,
              };

              // Flush tools if tool type changes (avoid mixing different tool types in same group)
              if (
                currentToolGroup.length > 0 &&
                currentToolGroup[0].action.type !== block.action.type
              ) {
                flushTools();
              }

              currentToolGroup.push(toolAction);
            } else if (block.type === "error") {
              flushTools();
              groups.push({
                type: "error",
                content: block.content,
                errorCode: block.errorCode,
                toolName: block.toolName,
                toolParams: block.toolParams,
                key: `error-${idx}`,
              });
            } else if (block.type === "markdown") {
              if (block.content.trim().length > 0) {
                flushTools();
                groups.push({
                  type: "markdown",
                  content: block.content,
                  key: `markdown-${idx}`,
                });
              }
            } else if (block.type === "code") {
              // Handle code blocks
              if (block.content.trim().length > 0) {
                flushTools();
                groups.push({
                  type: "code",
                  content: block.content,
                  language: block.language || "text",
                  key: `code-${idx}`,
                });
              }
            } else if (block.type === "thinking") {
              flushTools();
              groups.push({
                type: "thinking",
                content: block.content,
                key: `thinking-${idx}`,
              });
            } else if (block.type === "question") {
              flushTools();
              groups.push({
                type: "question",
                options: block.options,
                title: block.title,
                optional: block.optional,
                questions: block.questions,
                questionAnswers: message.questionAnswers, // 🔍 Pass questionAnswers from message
                key: `question-${idx}`,
              });
            }
          });
          flushTools();
        } else {
          if (parsedContent.displayText) {
            groups.push({
              type: "markdown",
              content: parsedContent.displayText,
              key: "markdown-legacy",
            });
          }
          if (parsedContent.actions && parsedContent.actions.length > 0) {
            currentToolGroup = parsedContent.actions.map((action, index) => ({
              action,
              index,
            }));
            flushTools();
          }
        }

        // Calculate firstUnclickedActionIndex for approval mode
        let firstUnclickedActionIndex: number | undefined = undefined;
        if (isLastMessage && parsedContent.actions) {
          for (let i = 0; i < parsedContent.actions.length; i++) {
            const actionId = `${message.id}-action-${i}`;
            const isClicked = clickedActions.has(actionId);
            const hasOutput = toolOutputs && toolOutputs[actionId];
            const hasHistoryOutput =
              !!nextUserMessage ||
              !!allMessages?.some((m) => m.actionIds?.includes(actionId));

            if (!isClicked && !hasOutput && !hasHistoryOutput) {
              firstUnclickedActionIndex = i;
              break;
            }
          }
        }

        let isInteractionBlocked = false;
        const renderGroups = groups;

        return renderGroups.map((group, index) => {
          const isLastGroup = index === renderGroups.length - 1;

          if (group.type === "response_number") {
            if (!showMetadataBar) return null;
            return (
              <React.Fragment key={group.key}>
                <ResponseMetadataBar
                  responseNumber={responseNumber!}
                  message={message}
                  previousUserMessage={previousUserMessage}
                  onRetryRequest={
                    onRetryRequest
                      ? () => onRetryRequest(message.id)
                      : undefined
                  }
                  onRevertConversation={onRevertConversation}
                  isStreaming={isGenerating}
                  conversationId={conversationId}
                  canRegenerate={canRegenerate}
                />
              </React.Fragment>
            );
          }

          // Render ThinkingBlock right after ResponseMetadataBar
          if (group.type === "thinking") {
            return (
              <React.Fragment key={group.key}>
                <ThinkingBlock
                  content={group.content}
                  isStreaming={isGenerating}
                />
              </React.Fragment>
            );
          }

          if (group.type === "streaming_text") {
            return (
              <React.Fragment key={group.key}>
                <StreamingTextBlock />
              </React.Fragment>
            );
          }

          // Pass all other groups to TagRouter (tools, markdown, question, error, warning)
          const content = (
            <TagRouter
              group={group}
              messageId={message.id}
              clickedActions={clickedActions}
              failedActions={failedActions}
              rejectedActions={rejectedActions}
              onToolClick={(action, msgId, actionIndex, type) =>
                onToolClick(action, message, actionIndex, type)
              }
              executionState={executionState}
              isLastMessage={isLastMessage}
              isRestored={isRestored}
              isLastGroup={isLastGroup}
              toolOutputs={toolOutputs}
              terminalStatus={terminalStatus}
              nextUserMessage={nextUserMessage}
              allMessages={allMessages}
              conversationId={conversationId}
              allActions={parsedContent.actions}
              isBlockedByPrecedingInteraction={isInteractionBlocked}
              singleLineReviewActions={singleLineReviewActions}
              onConfirmSingleLineAction={onConfirmSingleLineAction}
              onRejectSingleLineAction={onRejectSingleLineAction}
              onGitConfirm={onGitConfirm}
              onGitCancel={onGitCancel}
              gitStatusItems={gitStatusItems}
              gitStatusBranch={gitStatusBranch}
              isGitProcessing={isGitProcessing}
              isGitStatusVisible={isGitStatusVisible}
              onBackToHome={onBackToHome}
              knownFilePaths={knownFilePaths}
              isGenerating={isGenerating}
              onSelectOption={onSelectOption}
              onSendMessage={onSendMessage}
              firstUnclickedActionIndex={firstUnclickedActionIndex}
              isAntiInjectionProvider={!!message.antiSystemPromptInjection}
              dangerousCommands={dangerousCommands}
              onProceedDangerousCommand={onProceedDangerousCommand}
              onCancelDangerousCommand={onCancelDangerousCommand}
            />
          );

          // Update isInteractionBlocked based on group
          if (group.type === "question") {
            const isAnswered = !!message.selectedOption;
            if (!isAnswered) isInteractionBlocked = true;
          } else if (group.type === "tools") {
            const hasUnclickedOrBusyAction = group.items.some((item) => {
              const actionId = `${message.id}-action-${item.index}`;
              const hasOutput = toolOutputs && toolOutputs[actionId];
              const isClicked = clickedActions.has(actionId);
              const hasHistoryOutput =
                !!nextUserMessage ||
                !!allMessages?.some((m) => m.actionIds?.includes(actionId));
              if (!isClicked && !hasOutput && !hasHistoryOutput) {
                const isWriteTool =
                  item.action.type === "write_to_file" ||
                  item.action.type === "replace_in_file";
                if (isWriteTool) return false;
                return true;
              }
              if (item.action.type === "run_command" && !hasHistoryOutput) {
                const outputData = toolOutputs?.[actionId];
                const terminalId =
                  (outputData as any)?.terminalId ||
                  item.action.params.terminal_id;
                if (
                  terminalId &&
                  terminalStatus?.[terminalId] === TERMINAL_STATUS.BUSY
                )
                  return true;
              }
              return false;
            });
            if (hasUnclickedOrBusyAction) isInteractionBlocked = true;
          }

          return <React.Fragment key={group.key}>{content}</React.Fragment>;
        });
      })()}
    </div>
  );
};

// Memoize AIMessageBox to prevent re-renders during streaming
const AIMessageBox = React.memo(
  AIMessageBoxInternal,
  (prevProps, nextProps) => {
    // Performance optimization: shallow comparison of props
    // Only re-render if these critical props change

    const startTime = performance.now();

    // Message identity check
    if (prevProps.message.id !== nextProps.message.id) {
      return false; // Different message, re-render
    }

    // CRITICAL: During streaming, only re-render if content actually changed
    if (prevProps.isGenerating || nextProps.isGenerating) {
      // Check if message content changed
      const contentChanged =
        prevProps.message.content !== nextProps.message.content ||
        prevProps.message.thinking !== nextProps.message.thinking;

      // Check if streaming state changed (started/stopped)
      const streamingStateChanged =
        prevProps.isGenerating !== nextProps.isGenerating;

      // Only re-render if content or streaming state changed
      if (contentChanged || streamingStateChanged) {
        return false; // Re-render needed
      }
      return true; // Skip re-render
    }

    // Not streaming, check all critical props
    const sameContent = prevProps.message.content === nextProps.message.content;
    const sameParsed = prevProps.parsedContent === nextProps.parsedContent;
    const sameIsLastMessage =
      prevProps.isLastMessage === nextProps.isLastMessage;
    const sameHasNext =
      prevProps.hasNextAssistantMessage === nextProps.hasNextAssistantMessage;
    const sameResponseNumber =
      prevProps.responseNumber === nextProps.responseNumber;
    const sameSelectedOption =
      prevProps.message.selectedOption === nextProps.message.selectedOption;

    // Check if arrays/objects changed by reference (quick check)
    const sameClickedActions =
      prevProps.clickedActions === nextProps.clickedActions;
    const sameToolOutputs = prevProps.toolOutputs === nextProps.toolOutputs;
    const sameTerminalStatus =
      prevProps.terminalStatus === nextProps.terminalStatus;
    const sameCanRegenerate =
      prevProps.canRegenerate === nextProps.canRegenerate;

    // Check if dangerousCommands changed (reference equality is sufficient since it's a new object on update)
    const sameDangerousCommands =
      prevProps.dangerousCommands === nextProps.dangerousCommands;

    const shouldSkipRender =
      sameContent &&
      sameParsed &&
      sameIsLastMessage &&
      sameHasNext &&
      sameResponseNumber &&
      sameSelectedOption &&
      sameClickedActions &&
      sameToolOutputs &&
      sameTerminalStatus &&
      sameCanRegenerate &&
      sameDangerousCommands;

    const checkDuration = performance.now() - startTime;

    if (!shouldSkipRender) {
      const changedProps = [];
      if (!sameContent) changedProps.push("content");
      if (!sameParsed) changedProps.push("parsedContent");
      if (!sameIsLastMessage) changedProps.push("isLastMessage");
      if (!sameHasNext) changedProps.push("hasNextAssistantMessage");
      if (!sameResponseNumber) changedProps.push("responseNumber");
      if (!sameSelectedOption) changedProps.push("selectedOption");
      if (!sameClickedActions) changedProps.push("clickedActions");
      if (!sameToolOutputs) changedProps.push("toolOutputs");
      if (!sameTerminalStatus) changedProps.push("terminalStatus");
      if (!sameCanRegenerate) changedProps.push("canRegenerate");
    }

    return shouldSkipRender; // true = skip re-render
  },
);

export default AIMessageBox;
