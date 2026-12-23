/**
 * ------------------------------------------------------------------
 * ChatPanel
 * ------------------------------------------------------------------
 * Component gốc của feature chat: ghép ChatHeader, ChatBody và
 * ChatFooter, khởi tạo phiên chat (useChatSession) và state UI
 * (useUIState) rồi truyền xuống các thành phần con.
 *
 * Main features:
 * - Khởi tạo session chat từ currentChat và initialMessageData
 * - Render header, body (danh sách message đã parse) và footer
 * - Điều phối quay về trang chủ kèm summary (handleBackToHome)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React, { useCallback } from "react";

// ── UI ──
import { motion } from "motion/react";
import { FADE_UP, PANEL_ENTER, TRANSITION_BASE } from "@/shared/motion/motion.presets";
import ChatHeader from "./components/ChatHeader";
import ChatBody from "./components/chatbody/ChatBody";
import ChatFooter from "./components/ChatFooter";

// ── Hooks ──
import { useChatSession } from "./hooks/llm/useChatSession";
import { useUIState } from "./hooks/ui/useUIState";
import type { InitialMessageData } from "./hooks/llm/useChatSession";

// ── Types ──
import { ChatSession } from "./types/chat/chat.types";

// ─── Interfaces ─────────────────────────────────────────────────────────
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

// ─── Component ──────────────────────────────────────────────────────────
const ChatPanel: React.FC<ChatPanelProps> = ({
  currentChat,
  onBack,
  onLoadConversation,
  initialMessageData,
  onClearInitialData,
  workflowAgentId,
}) => {
  // ── State ──
  const ui = useUIState();

  const session = useChatSession({
    currentChat,
    initialMessageData,
    onBack,
    onClearInitialData,
    workflowAgentId,
  });

  // ── Derived ──
  const { messages } = session;


  // ── Callbacks ──
  const handleBackToHome = useCallback(
    (summary: string) => {
      onBack(summary);
    },
    [onBack],
  );

  // ── Render ──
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
        onSendMessage={session.wrappedSendMessage}
        executionState={session.executionState}
        toolOutputs={session.toolOutputs}
        onLoadConversation={onLoadConversation}
        conversationId={session.currentConversationId}
        workflowAgentId={workflowAgentId}

        onSelectOption={session.handleSelectOption}
        isRestored={session.isRestored}

        hasInitialMessage={!!initialMessageData}
        onRevertConversation={session.handleRevertConversation}
        onAutoScrollPausedChange={ui.setAutoScrollPaused}
        scrollToBottomRef={session.scrollToBottomRef}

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

// P0-03 FIX: Remove custom comparator — callback === checks always fail on parent rerender
// Use default React.memo shallow comparison
export default React.memo(ChatPanel);