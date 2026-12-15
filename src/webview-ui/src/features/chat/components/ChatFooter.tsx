import { extensionService } from "@/shared/platform/extension.service";
/**
 * ------------------------------------------------------------------
 * ChatFooter
 * ------------------------------------------------------------------
 * Thành phần chân trang của giao diện chat, chịu trách nhiệm hiển thị
 * ô nhập tin nhắn (MessageInput) và danh sách file đính kèm (FilesPreviews).
 *
 * Main features:
 * - Hiển thị input area và preview files
 * - Truyền props xuống MessageInput và quản lý trạng thái UI cục bộ
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React, { useEffect, useMemo, useRef } from "react";
import { useBackendConnection } from "@/context/BackendConnectionContext";

// ── Hooks & Stores ──
import { useBrowserSession } from "../hooks/llm/useBrowserSession";
import { ProviderConnectionStore } from "../stores/provider_connection.store";
import { useDraftManagement } from "../hooks/conversation/useDraftManagement";
import { useExternalMessages } from "../hooks/events/useExternalMessages";
import { useChatComposerActions } from "../hooks/handlers/useChatComposerActions";
import { useTextareaHandlers } from "../hooks/handlers/useTextareaHandlers";
import { useChatAttachments } from "../hooks/workspace/useChatAttachments";
import type { ChatSessionState } from "../hooks/llm/useChatSession";
import type { useUIState } from "../hooks/ui/useUIState";
import type { ChatSession } from "../types/chat.types";

// ── Components ──
import { Composer, FilesPreviews } from "@/features/composer";
import QueuedMessageBar from "./QueuedMessageBar";

// ─── Interfaces ────────────────────────────────────────────────────────
interface ChatFooterProps {
  message: string;
  setMessage: React.Dispatch<React.SetStateAction<string>>;
  isHistoryMode: boolean;
  uploadedFiles: any[];
  attachedItems: any[];
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  handleTextareaChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  handlePaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
  handleFileSelect: (accept?: string, textOnly?: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onOpenProjectStructure: () => void;
  showChangesDropdown: boolean;
  setShowChangesDropdown: (value: boolean) => void;
  messages: any[];
  handleSend: (model: any, account: any) => void;
  hasProjectContext: boolean;
  onOpenProjectContext: () => void;
  folderPath: string | null;
  isConversationStarted: boolean;
  currentModel: any;
  setCurrentModel: (model: any) => void;
  currentAccount: any;
  setCurrentAccount: (account: any) => void;
  isProcessing: boolean;
  isStreaming: boolean;
  onStopGeneration: () => void;
  showBrowserWarning: boolean;
  isLaunchingBrowser: boolean;
  onLaunchBrowserSession: () => void;

  removeAttachedItem: (id: string) => void;
  onOpenImage: (file: any) => void;
  removeFile: (id: string) => void;
  externalFileInputRef: React.RefObject<HTMLInputElement>;
  handleExternalFileInputChange: (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => void;
  handleFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  footerPaddingBottom: string;

  onRevertConversation?: (messageId: string, timestamp: number) => void;
  autoScrollPaused?: boolean;
  scrollToBottom?: () => void;
  /** Gọi khi xác nhận chọn skill — truyền toàn bộ tập skill mới (thay thế tập cũ). */
  onSelectSkills?: (items: any[]) => void;
  /** Tool format cho conversation này */
  conversationToolFormat?: "xml" | "json";
  onConversationToolFormatToggle?: () => void;
  /** Hàng đợi message hiển thị trên cùng footer */
  queuedSlot?: React.ReactNode;
}

// ─── Component ──────────────────────────────────────────────────────────
const ChatFooterView: React.FC<ChatFooterProps> = ({
  message,
  setMessage,
  isHistoryMode,
  uploadedFiles,
  attachedItems,
  textareaRef,
  handleTextareaChange,
  handleKeyDown,
  handlePaste,
  handleDragOver,
  handleDrop,
  handleFileSelect,
  fileInputRef,
  onOpenProjectStructure,
  showChangesDropdown,
  setShowChangesDropdown,
  messages,
  handleSend,
  hasProjectContext,
  onOpenProjectContext,
  folderPath,
  isConversationStarted,
  currentModel,
  setCurrentModel,
  currentAccount,
  setCurrentAccount,
  isProcessing,
  isStreaming,
  onStopGeneration,
  showBrowserWarning,
  isLaunchingBrowser,
  onLaunchBrowserSession,

  removeAttachedItem,
  onOpenImage,
  removeFile,
  externalFileInputRef,
  handleExternalFileInputChange,
  handleFileInputChange,
  footerPaddingBottom,

  onRevertConversation,
  autoScrollPaused = false,
  scrollToBottom,
  onSelectSkills,
  conversationToolFormat,
  onConversationToolFormatToggle,
  queuedSlot,
}) => {
  // ── Refs ──
  const renderCountRef = React.useRef(0);
  renderCountRef.current++;

  // ── Derived ─
  const responseRange = React.useMemo(() => {
    // Count all assistant responses
    const assistantResponses = messages.filter((m) => m.role === "assistant");
    const totalResponses = assistantResponses.length;

    if (totalResponses === 0) return null;

    return { start: 1, end: totalResponses };
  }, [messages]);

  // ── Render ──
  return (
    <div
      id="chat-footer-container"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        backgroundColor: "var(--secondary-bg)",
        zIndex: 100,
        paddingBottom: 0,
        overflow: "visible",
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: "none" }}
        onChange={handleFileInputChange}
      />
      <input
        ref={externalFileInputRef}
        type="file"
        multiple
        style={{ display: "none" }}
        onChange={handleExternalFileInputChange}
      />

      <div
        className="chat-footer-inner"
        style={{
          width: "100%",
          maxWidth: 900,
          margin: "0 auto",
          padding: "0 12px",
          boxSizing: "border-box",
        }}
      >
        {queuedSlot}
        <FilesPreviews
          uploadedFiles={uploadedFiles}
          attachedItems={attachedItems}
          onRemoveFile={removeFile}
          onRemoveAttachedItem={removeAttachedItem}
          onOpenImage={onOpenImage}
          onAttachedItemClick={(item) => {
            const hostApi = extensionService;
            if (!hostApi) return;
            if (item.type === "file") {
              hostApi.postMessage({
                command: "openFile",
                path: item.path,
              });
            } else if (item.type === "text-snippet") {
              // Show text snippet content in a modal or copy to clipboard
              // For now, just log - could open in editor or show preview
            }
          }}
        />

        <div style={{ position: "relative" }}>
          <Composer
            message={message}
            setMessage={setMessage}
            isHistoryMode={isHistoryMode}
            uploadedFiles={uploadedFiles}
            attachedItems={attachedItems}
            textareaRef={textareaRef}
            handleTextareaChange={handleTextareaChange}
            handleKeyDown={handleKeyDown}
            handlePaste={handlePaste}
            handleDragOver={handleDragOver}
            handleDrop={handleDrop}
            handleFileSelect={handleFileSelect}
            fileInputRef={fileInputRef}
            onOpenProjectStructure={onOpenProjectStructure}
            showChangesDropdown={showChangesDropdown}
            setShowChangesDropdown={setShowChangesDropdown}
            messages={messages}
            handleSend={handleSend}
            hasProjectContext={hasProjectContext}
            onOpenProjectContext={onOpenProjectContext}
            folderPath={folderPath}
            isConversationStarted={isConversationStarted}
            currentModel={currentModel}
            setCurrentModel={setCurrentModel}
            currentAccount={currentAccount}
            setCurrentAccount={setCurrentAccount}
            isProcessing={isProcessing}
            isStreaming={isStreaming}
            onStopGeneration={onStopGeneration}
            showBrowserWarning={showBrowserWarning}
            isLaunchingBrowser={isLaunchingBrowser}
            onLaunchBrowserSession={onLaunchBrowserSession}

            onReviewClick={() => {}}
            onRevertConversation={onRevertConversation}
            autoScrollPaused={autoScrollPaused}
            scrollToBottom={scrollToBottom}
            onSelectSkills={onSelectSkills}
            conversationToolFormat={conversationToolFormat}
            onConversationToolFormatToggle={onConversationToolFormatToggle}
          />
        </div>
      </div>
    </div>
  );
};

// 🚀 PERF: Wrap with React.memo to prevent re-renders when parent ChatPanel re-renders
// TEMPORARY: Disable React.memo for debugging
// ─── Container ──────────────────────────────────────────────────────────
interface ChatFooterContainerProps {
  session: ChatSessionState;

  ui: ReturnType<typeof useUIState>;
  currentChat: ChatSession | null;
  hasInitialMessage: boolean;
}

const ChatFooter: React.FC<ChatFooterContainerProps> = ({
  session,
  ui,
  currentChat,
  hasInitialMessage,
}) => {
  const { apiUrl: backendApiUrl } = useBackendConnection();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const {
    message,
    setMessage,
    clearDraft,
    handleKeyDown: handleDraftKeyDown,
    undoStackRef,
    undoIndexRef,
  } = useDraftManagement(session.currentConversationId, session.revertInput);

  const att = useChatAttachments({
    accountId: session.currentAccount?.id,
    modelId: session.currentModel?.id,
    folderPath: currentChat?.folderPath || null,
  });

  const { showBrowserWarning, isLaunchingBrowser, launchBrowserSession } =
    useBrowserSession(session.currentModel, session.currentAccount, backendApiUrl);

  // ASSUMED: message assistant cuối còn block question tức là đang chờ người dùng trả lời (cùng logic inboxBlocked trong useChatSession)
  const lastParsed = session.parsedMessages[session.parsedMessages.length - 1];
  const hasPendingQuestion =
    lastParsed?.role === "assistant" &&
    !!lastParsed.parsed?.contentBlocks?.some((b: any) => b.type === "question");

  const { handleSend, handleStopGeneration } = useChatComposerActions({
    message,
    setMessage,
    uploadedFiles: att.uploadedFiles,
    attachedItems: att.attachedItems,
    invalidExternalFiles: att.invalidExternalFiles,
    currentModelRef: session.currentModelRef,
    currentAccountRef: session.currentAccountRef,
    textareaRef,
    clearDraft,
    clearFiles: att.clearFiles,
    clearAttachedItems: att.clearAttachedItems,
    clearInvalidExternalFiles: att.clearInvalidExternalFiles,
    undoStackRef,
    undoIndexRef,
    wrappedSendMessage: session.wrappedSendMessage,
    currentConversationId: session.currentConversationId,
    messages: session.messages,
    currentChat,
    stopGeneration: session.stopGeneration,
    setIsProcessing: session.setIsProcessing,
    setMessages: session.setMessages,
    isStoppedRef: session.isStoppedRef,
    isBusy:
      session.isProcessing ||
      session.executionState.status === "running" ||
      hasPendingQuestion,
  });

  const { handleTextareaChange, handleKeyDown, handleOpenImage } =
    useTextareaHandlers({ setMessage, handleDraftKeyDown });

  useExternalMessages({
    currentChat,
    currentConversationId: session.currentConversationId,
    messages: session.messages,
    setMessages: session.setMessages,
    setProjectContext: ui.setProjectContext,
    addAttachedItem: att.addAttachedItem,
  });

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        240,
      )}px`;
    }
  }, [message]);

  const isHistoryMode = useMemo(() => {
    return !!(currentChat as any)?.conversationId && !currentChat?.canAccept;
  }, [currentChat]);

  const footerPaddingBottom =
    (showBrowserWarning && session.currentModel?.providerId === "zai-browser") ||
    (ProviderConnectionStore.get(session.currentModel?.providerId) === "mcp" &&
      !session.currentAccount?.id)
      ? "20px"
      : "8px";
  const footerModel = session.currentModel;

  return (
    <ChatFooterView
      message={message}
      setMessage={setMessage}
      isHistoryMode={isHistoryMode}
      uploadedFiles={att.uploadedFiles}
      attachedItems={att.attachedItems}
      textareaRef={textareaRef}
      handleTextareaChange={handleTextareaChange}
      handleKeyDown={handleKeyDown}
      handlePaste={att.handlePaste}
      handleDragOver={att.handleDragOver}
      handleDrop={att.handleDrop}
      handleFileSelect={att.handleFileSelect}
      fileInputRef={att.fileInputRef}
      onOpenProjectStructure={() => ui.setShowProjectStructureDrawer(true)}
      showChangesDropdown={ui.showChangesDropdown}
      setShowChangesDropdown={ui.setShowChangesDropdown}
      messages={session.messages}
      handleSend={handleSend}
      hasProjectContext={!!ui.projectContext}
      onOpenProjectContext={() => ui.setShowProjectContextModal(true)}
      folderPath={currentChat?.folderPath || null}
      isConversationStarted={session.messages.length > 0 || hasInitialMessage}
      currentModel={footerModel}
      setCurrentModel={session.setCurrentModel}
      currentAccount={session.currentAccount}
      setCurrentAccount={session.setCurrentAccount}
      isProcessing={
        session.isProcessing || session.executionState.status === "running"
      }
      isStreaming={session.isStreaming}
      onStopGeneration={handleStopGeneration}
      showBrowserWarning={showBrowserWarning}
      isLaunchingBrowser={isLaunchingBrowser}
      onLaunchBrowserSession={launchBrowserSession}
      removeAttachedItem={att.handleRemoveAttachedItem}
      onOpenImage={handleOpenImage}
      removeFile={att.removeFile}
      externalFileInputRef={att.externalFileInputRef}
      handleExternalFileInputChange={att.handleExternalFileInputChange}
      handleFileInputChange={att.handleFileInputChange}
      footerPaddingBottom={footerPaddingBottom}
      onRevertConversation={session.handleRevertConversation}
      autoScrollPaused={ui.autoScrollPaused}
      scrollToBottom={session.scrollToBottomRef.current || undefined}
      onSelectSkills={(items) => {
        att.attachedItems
          .filter((i: any) => i.type === "skill")
          .forEach((i: any) => att.handleRemoveAttachedItem(i.id));
        items.forEach((item) => att.addAttachedItemWithCache(item));
      }}
      conversationToolFormat={session.conversationToolFormat}
      onConversationToolFormatToggle={session.handleToolFormatToggle}
      queuedSlot={
        <QueuedMessageBar
          conversationId={session.currentConversationId}
          onRestore={(item) => {
            setMessage((prev) => (prev ? `${item.text}\n${prev}` : item.text));
            // ASSUMED: chỉ khôi phục attachedItems (có type); file upload gốc không khôi phục được
            item.files
              .filter((f: any) => f?.type === "skill" || f?.type === "file" || f?.type === "text-snippet")
              .forEach((f: any) => att.addAttachedItemWithCache(f));
          }}
        />
      }
    />
  );
};

export default ChatFooter;
