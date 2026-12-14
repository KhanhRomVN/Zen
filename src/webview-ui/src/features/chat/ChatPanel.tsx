import React, { useCallback } from "react";
import { motion } from "motion/react";
import { FADE_UP, PANEL_ENTER, TRANSITION_BASE } from "@/shared/motion/motion.presets";

import { useChatSession } from "./hooks/llm/useChatSession";

import { useUIState } from "./hooks/ui/useUIState";
import type { InitialMessageData } from "./hooks/llm/useChatSession";

import { ChatSession } from "./types/chat.types";

import ChatHeader from "./components/ChatHeader";
import ChatBody from "./components/chatbody/ChatBody";
import ChatFooter from "./components/ChatFooter";

interface ChatPanelProps {
  currentChat: ChatSession | null;
  onBack: (contentToReturn?: string) => void;
  onLoadConversation?: (
    conversationId: string,
    sessionId: number,
    folderPath: string | null,
  ) => void;
  initialMessageData?: InitialMessageData | null;
  onClearInitialData?: () => void;
  workflowAgentId?: string | null;
}

const ChatPanel: React.FC<ChatPanelProps> = ({
  currentChat,
  onBack,
  onLoadConversation,
  initialMessageData,
  onClearInitialData,
  workflowAgentId,
}) => {

  const ui = useUIState();

  const session = useChatSession({
    currentChat,
    initialMessageData,
    onBack,
    onClearInitialData,
    workflowAgentId,
  });

  const { messages } = session;

  const handleBackToHome = useCallback(
    (summary: string) => {
      onBack(summary);
    },
    [onBack],
  );

  const firstRequestMessage = messages.find((m) => m.role === "user");

  return (
    <motion.div
      className="chat-panel"
      {...PANEL_ENTER}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "var(--secondary-bg)",
        color: "var(--vscode-editor-foreground)",
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={TRANSITION_BASE}
        style={{ flexShrink: 0, position: "relative", zIndex: 2 }}
      >
        <ChatHeader
          session={session}
          displayedModel={session.currentModel}
          ui={ui}
          onBack={onBack}
        />
      </motion.div>

      <ChatBody
        messages={session.parsedMessages}
        isProcessing={session.isProcessing}
        isContinuing={session.isContinuing}
        onSendToolRequest={session.memoizedHandleToolRequest}
        onSendMessage={session.memoizedWrappedSendMessage}
        executionState={session.executionState}
        toolOutputs={session.toolOutputs}
        terminalStatus={session.terminalStatus}
        firstRequestMessageId={firstRequestMessage?.id}
        onLoadConversation={onLoadConversation}
        conversationId={session.currentConversationId}
        workflowAgentId={workflowAgentId}
        onToolAction={session.handleToolAction}
        onSelectOption={session.handleSelectOption}
        isRestored={session.isRestored}

        hasInitialMessage={!!initialMessageData}
        onRevertConversation={session.handleRevertConversation}
        onAutoScrollPausedChange={ui.setAutoScrollPaused}
        scrollToBottomRef={session.scrollToBottomRef}
        singleLineReviewActions={session.singleLineReviewActions}
        onConfirmSingleLineAction={session.confirmSingleLineAction}
        onRejectSingleLineAction={session.rejectSingleLineAction}
        isSearchOpen={ui.isSearchOpen}
        searchQuery={ui.searchQuery}
        onSearchQueryChange={ui.setSearchQuery}
        onCloseSearch={() => {
          ui.setIsSearchOpen(false);
          ui.setSearchQuery("");
        }}

        onBackToHome={handleBackToHome}
        isLoadingConversation={session.isLoadingConversation}
        canRegenerate={session.canRegenerate}
        toolFormat={session.conversationToolFormat}
        dangerousCommands={session.dangerousCommands}
        onProceedDangerousCommand={session.proceedDangerousCommand}
        onCancelDangerousCommand={session.cancelDangerousCommand}
      />

      <motion.div
        {...FADE_UP}
        transition={{ ...FADE_UP.transition, delay: 0.15 }}
        style={{ flexShrink: 0, position: "relative", zIndex: 2 }}
      >
        <ChatFooter
          session={session}
          ui={ui}
          currentChat={currentChat}
          hasInitialMessage={!!initialMessageData}
        />
      </motion.div>
    </motion.div>
  );
};

export default React.memo(ChatPanel, (prevProps, nextProps) => {
  const sessionIdSame =
    prevProps.currentChat?.sessionId === nextProps.currentChat?.sessionId;
  const folderPathSame =
    prevProps.currentChat?.folderPath === nextProps.currentChat?.folderPath;
  const conversationIdSame =
    (prevProps.currentChat as any)?.conversationId ===
    (nextProps.currentChat as any)?.conversationId;
  const initialDataSame =
    prevProps.initialMessageData === nextProps.initialMessageData;
  const onBackSame = prevProps.onBack === nextProps.onBack;
  const onLoadConvSame =
    prevProps.onLoadConversation === nextProps.onLoadConversation;
  const onClearSame =
    prevProps.onClearInitialData === nextProps.onClearInitialData;
  const agentIdSame = prevProps.workflowAgentId === nextProps.workflowAgentId;

  return (
    sessionIdSame &&
    folderPathSame &&
    conversationIdSame &&
    initialDataSame &&
    onBackSame &&
    onLoadConvSame &&
    onClearSame &&
    agentIdSame
  );
});