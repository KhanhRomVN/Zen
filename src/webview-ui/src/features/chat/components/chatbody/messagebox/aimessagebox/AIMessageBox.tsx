
import React from "react";

// CONSTANTS


// TYPES
import { Message } from "../../../../types/chat/message.types";
import type { ToolAction } from "../../../../types/chat/response.types";
import { ParsedResponse } from "../../../../processing/parsers/response/response.parser";
import { GroupType } from "../../../../types/tool/renderer.types";

// COMPONENTS
import GroupRouter from "./GroupRouter";
import MessageBar from "../../MessageBar";
import { getKnownPaths } from "../../../../utils/known-paths.util";

// CONTEXT
import { useSettings } from "@/context/SettingsContext";

interface AIMessageBoxProps {
  message: Message;
  parsedContent: ParsedResponse;
  dispatchedActionIds: Set<string>;
  rejectedActions?: Set<string>;
  onToolClick: (action: ToolAction, message: Message, index: number) => void;
  isLastMessage?: boolean;
  hasNextAssistantMessage?: boolean;
  isRestored?: boolean;
  toolOutputs?: Record<string, { output: string; isError: boolean }>;
  nextUserMessage?: Message;
  allMessages?: Message[];
  conversationId?: string;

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
  onBackToHome?: (summary: string) => void;
  responseNumber?: number | null;
  onRetryRequest?: (messageId: string) => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  canRegenerate?: boolean;

}

const AIMessageBoxInternal: React.FC<AIMessageBoxProps> = ({
  message,
  parsedContent,
  dispatchedActionIds,
  rejectedActions,
  onToolClick,
  isLastMessage,
  hasNextAssistantMessage = false,
  isRestored = false,
  toolOutputs,
  nextUserMessage,
  allMessages,
  conversationId,
  isGenerating,
  onSendMessage,
  onSelectOption,
  onBackToHome,
  responseNumber,
  onRetryRequest,
  onRevertConversation,
  canRegenerate = true,
  
}) => {
  const { showMetadataBar } = useSettings();
  const streamingThinking = isGenerating ? message.thinking || "" : "";
  const prevUserMsgCacheRef = React.useRef<{
    allMessagesLength: number;
    messageId: string;
    result: Message | null;
  } | null>(null);

  const previousUserMessage = React.useMemo((): Message | null => {
    if (!allMessages || !message) return null;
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

  const knownFilePaths = getKnownPaths(allMessages ?? [], message.id);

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
        marginBottom: 0,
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

        let currentToolGroup: { action: ToolAction; index: number }[] = [];
        const blocks = parsedContent.contentBlocks || [];

        if (isGenerating && blocks.length === 0 && streamingThinking) {
          groups.push({
            type: "thinking",
            content: streamingThinking,
            key: "thinking-streaming",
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
          groups.push({
            type: "error",
            content:
              "Response contains only internal reasoning (thinking blocks) with no visible content or actions. The AI may need to continue or regenerate the response.",
            key: "only-thinking-error",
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
            } else if (
              block.type === "markdown" ||
              block.type === "question"
            ) {
              if (block.type !== "question" && !block.content.trim()) return;
              flushTools();
              groups.push({
                ...block,

                ...(block.type === "question" && {
                  questionAnswers: message.questionAnswers,
                }),
                key: `${block.type}-${idx}`,
              });
            } else if (block.type === "thinking") {
              flushTools();
              groups.push({ ...block, key: `thinking-${idx}` });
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
            const isClicked = dispatchedActionIds.has(actionId);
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


        const renderGroups = groups;

        const groupNodes = renderGroups.map((group, index) => {
          const isLastGroup = index === renderGroups.length - 1;

          if (group.type === "response_number") {
            if (!showMetadataBar) return null;
            return (
              <React.Fragment key={group.key}>
                <MessageBar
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

          // ASSUMED: ThinkingBlock removed, thinking groups are no longer rendered
          if (group.type === "thinking") return null;

          // Pass all other groups to GroupRouter (tools, markdown, question, error, warning)
          const content = (
            <GroupRouter
              group={group}
              messageId={message.id}
              dispatchedActionIds={dispatchedActionIds}
              rejectedActions={rejectedActions}
              onToolClick={(action, msgId, actionIndex) =>
                onToolClick(action, message, actionIndex)
              }
              isLastMessage={isLastMessage}
              isRestored={isRestored}
              isLastGroup={isLastGroup}
              toolOutputs={toolOutputs}
              nextUserMessage={nextUserMessage}
              allMessages={allMessages}
              conversationId={conversationId}

              onBackToHome={onBackToHome}
              knownFilePaths={knownFilePaths}
              isGenerating={isGenerating}
              onSelectOption={onSelectOption}
              onSendMessage={onSendMessage}
              firstUnclickedActionIndex={firstUnclickedActionIndex}
            />
          );


          return <React.Fragment key={group.key}>{content}</React.Fragment>;
        });

        return <>{groupNodes}</>;
      })()}
    </div>
  );
};

// Memoize AIMessageBox to prevent re-renders during streaming
const AIMessageBox = React.memo(AIMessageBoxInternal);

export default AIMessageBox;
