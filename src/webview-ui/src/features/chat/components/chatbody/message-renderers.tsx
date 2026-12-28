/**
 * ------------------------------------------------------------------
 * Message Renderers
 * ------------------------------------------------------------------
 * Render từng dòng message của ChatBody.
 *
 * Main functions:
 * - createMessageRenderers() : Tạo renderOne, renderQuestionRow, renderIncoming
 * ------------------------------------------------------------------
 */

import React from "react";
import { ReceiveMessageRow } from "../../agents/agent.registry";
import { parseAgentMessage } from "../../utils/agent_message.util";
import type { ChatBodyProps } from "../../types/chat/chat-body.types";
import type { buildChatLayout } from "./chat-layout.service";
import MessageBoxWithErrorBoundary from "./messagebox/MessageBox";
import MessageBar from "./MessageBar";

type BoxProps = React.ComponentProps<typeof MessageBoxWithErrorBoundary>;
type ChatLayout = ReturnType<typeof buildChatLayout>;

interface MessageRendererDeps {
  messages: ChatBodyProps["messages"];
  visibleMessages: ChatBodyProps["messages"];
  isProcessing: boolean | undefined;
  messageById: ChatLayout["messageById"];
  messageToResponseNumber: ChatLayout["messageToResponseNumber"];
  previousUserById: ChatLayout["previousUserById"];
  nextUserById: ChatLayout["nextUserById"];
  getAnswers: ChatLayout["getAnswers"];
  collapsedSections: Set<string>;
  toggleCollapse: (sectionId: string) => void;
  dispatchedActionIds: BoxProps["dispatchedActionIds"];
  rejectedActions: BoxProps["rejectedActions"];
  handleToolClick: BoxProps["onToolClick"];
  lastAssistantIndex: number;
  toolOutputs: BoxProps["toolOutputs"];
  conversationId: BoxProps["conversationId"];
  isRestored: BoxProps["isRestored"];
  onSendMessage: BoxProps["onSendMessage"];
  onSelectOption: BoxProps["onSelectOption"];
  onRevertConversation: BoxProps["onRevertConversation"];
  handleRegenerateRequest: BoxProps["onRegenerateRequest"];
  handleEditRequest: unknown;
  onBackToHome: BoxProps["onBackToHome"];
  handleRetryRequest: NonNullable<BoxProps["onRetryRequest"]>;
  canRegenerate: BoxProps["canRegenerate"];
  showMetadataBar: boolean;
}

export const createMessageRenderers = ({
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
}: MessageRendererDeps) => {
  const renderOne = (
    message: ChatBodyProps["messages"][number],
    index: number,
    inSection = false,
    actionFilter?: (actionIndex: number) => boolean,
    skipResponseNumber = false,
  ): React.ReactNode => {
    const parsedMessage = messageById.get(message.id);
    if (!parsedMessage?.parsed) return null;
    if (
      !actionFilter &&
      isProcessing &&
      message.role === "assistant" &&
      index === visibleMessages.length - 1
    )
      return null;

    const currentResponseNumber =
      message.role === "assistant"
        ? messageToResponseNumber.get(message.id) || null
        : null;

    const nextUserMessage = nextUserById.get(message.id);


    const nextVisibleMessage = visibleMessages[index + 1];
    const hasNextAssistantMessage = nextVisibleMessage?.role === "assistant";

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
                    (b.type === "tool" &&
                      (!actionFilter || actionFilter(b.actionIndex))) ||
                    (b.type === "question" &&
                      (!actionFilter || actionFilter(Infinity))),
                ),
              }
            : parsedMessage.parsed
        }
        nextUserMessage={nextUserMessage}
        responseNumber={skipResponseNumber ? null : currentResponseNumber}
        isGenerating={isProcessing && index === visibleMessages.length - 1}
        isCollapsed={
          message.role === "user"
            ? collapsedSections.has(`prompt-${message.id}`)
            : false
        }
        onToggleCollapse={() => toggleCollapse(`prompt-${message.id}`)}
        dispatchedActionIds={dispatchedActionIds}
        rejectedActions={rejectedActions}
        onToolClick={handleToolClick}
        isLastMessage={
          message.role === "assistant" &&
          (index === visibleMessages.length - 1 ||
            index === lastAssistantIndex) &&
          !hasNextAssistantMessage
        }
        hasNextAssistantMessage={hasNextAssistantMessage}
        toolOutputs={toolOutputs}
        allMessages={messages}
        conversationId={conversationId}
        isRestored={isRestored}
        onSendMessage={onSendMessage}
        onSelectOption={onSelectOption}
        onRevertConversation={onRevertConversation}
        onRegenerateRequest={handleRegenerateRequest}
        {...({ onEditRequest: handleEditRequest } as any)}
        onBackToHome={onBackToHome}
        onRetryRequest={handleRetryRequest}
        canRegenerate={canRegenerate}
      />
    );
  };

  const renderQuestionRow = (
    m: ChatBodyProps["messages"][number],
    index: number,
  ): React.ReactNode => (
    <div key={m.id}>
      {showMetadataBar && (
        <MessageBar
          responseNumber={messageToResponseNumber.get(m.id)!}
          message={m}
          previousUserMessage={previousUserById.get(m.id) ?? null}
          onRetryRequest={() => handleRetryRequest(m.id)}
          onRevertConversation={onRevertConversation}
          conversationId={conversationId}
          canRegenerate={canRegenerate}
        />
      )}
      {renderOne(m, index, false, undefined, true)}
    </div>
  );
  const renderIncoming = (
    m: ChatBodyProps["messages"][number],
  ): React.ReactNode => {
    const incoming = parseAgentMessage(m.content);
    if (!incoming) return null;
    return (
      <div key={m.id}>
        <ReceiveMessageRow
          from={incoming.from}
          body={incoming.body}
          dim={m.isCancelled}
        />
      </div>
    );
  };

  return { renderOne, renderQuestionRow, renderIncoming };
};
