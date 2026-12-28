/**
 * ------------------------------------------------------------------
 * ChatHeader
 * ------------------------------------------------------------------
 * Thanh tiêu đề của giao diện chat, hiển thị thông tin cuộc hội thoại hiện tại
 * bao gồm tiêu đề, model đang sử dụng, tài khoản và thống kê token/request.
 * Cung cấp menu hành động (copy, export, delete) và tìm kiếm trong chat.
 *
 * Main features:
 * - Hiển thị tiêu đề cuộc trò chuyện (từ metadata hoặc trích xuất từ message đầu tiên)
 * - Hiển thị favicon, tên provider/model và email tài khoản
 * - Badge thống kê tokens/requests
 * - Menu 3 chấm cho các hành động: Copy Markdown/JSON, Export, Delete
 * - Nút tìm kiếm nhanh trong nội dung chat
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ─
import React, { useMemo, useState } from "react";
import DeleteAgentConfirmDrawer from "./DeleteAgentConfirmDrawer";
import { useAccountStats } from "@/shared/hooks/useAccountStats";
import { useContextUsage } from "../hooks/messages/useContextUsage";
import { useConversationTokenPeak } from "../hooks/messages/useConversationTokenPeak";
import { useConversationTokenStats } from "../hooks/messages/useConversationTokenStats";
import { useConversationMenuActions } from "../hooks/conversation/useConversationMenuActions";
import type { ChatSessionState } from "../hooks/llm/useChatSession";
import type { useChatUIState } from "../hooks/ui/useChatUIState";
import { useWorkflowStore } from "../stores/workflow.store";
import { AGENT_REGISTRY } from "../agents/agent.registry";
import { ORCHESTRATOR_AGENT, isOrchestratorAgent } from "../agents/agent.registry";
import { extractFirstUserMessage } from "../utils/user-message.util";
import { getFaviconUrl } from "@/shared/utils/favicon.util";
import { ProviderConnectionTypeStore } from "../stores/provider_connection_type.store";
import { ConversationMenu } from "./chatheader/ConversationMenu";
import { BadgeIcon } from "./chatheader/StatsBadge";
import { StatsRow } from "./chatheader/StatsRow";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ChatHeaderProps {
  displayedModel: any;
  currentAccount: any;
  setCurrentAccount: (account: any) => void;

  messages?: any[];
  conversationTitle?: string;
  /** Badge loại agent hiển thị cạnh title */
  agentBadge?: { label: string; color: string };
  currentConversationId?: string | null;
  currentTaskName: string | null;

  contextUsage: { prompt: number; completion: number; total: number };
  chatTokens?: number;
  chatRequests?: number;

  isSearchOpen: boolean;
  setIsSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  searchQuery: string;
  setSearchQuery: (value: string) => void;

  onCopyAsMarkdown?: () => void;
  onCopyAsJson?: () => void;
  onDeleteConversation?: () => void;
  onExportAsJson?: () => void;
}

// ─── Component ─────────────────────────────────────────────────────────
const ChatHeaderView: React.FC<ChatHeaderProps> = ({
  displayedModel,
  currentAccount,
  setCurrentAccount,
  conversationTitle,
  agentBadge,
  currentConversationId,
  currentTaskName,
  contextUsage,
  chatTokens,
  chatRequests,
  isSearchOpen,
  setIsSearchOpen,
  searchQuery,
  setSearchQuery,
  onCopyAsMarkdown,
  onCopyAsJson,
  onDeleteConversation,
  onExportAsJson,
  messages,
}) => {
  // ── Hooks ──
  useAccountStats({
    accountId: currentAccount?.id,
    onStats: (freshAccount) => {
      setCurrentAccount((prev: any) => ({ ...prev, ...freshAccount }));
    },
  });

  // ── Derived ──
  const providerId = displayedModel?.providerId || "";
  const { currentTotalTokenConv, maxTotalTokenConv } = useConversationTokenPeak(
    providerId,
    displayedModel?.id || "",
    contextUsage.total,
  );
  const faviconUrl =
    displayedModel?.favicon ||
    getFaviconUrl(ProviderConnectionTypeStore.getWebsite(providerId), 64);

  const usageNum =
    currentAccount?.usage != null ? Number(currentAccount.usage) : null;
  const usageColor =
    usageNum == null
      ? "var(--vscode-charts-purple, #a855f7)"
      : usageNum >= 90
        ? "var(--vscode-editorError-foreground, #ef4444)"
        : usageNum >= 70
          ? "var(--vscode-editorWarning-foreground, #f97316)"
          : "var(--vscode-charts-purple, #a855f7)";

  const dayRequests = currentAccount?.period_requests ?? null;
  const dayTokens = currentAccount?.period_tokens ?? null;

  const derivedTitle = React.useMemo(() => {
    const firstMsgTitle = extractFirstUserMessage(messages || []);

    if (conversationTitle) return conversationTitle;
    if (currentTaskName) return currentTaskName;
    // Fallback for req1 when no title is set yet
    return firstMsgTitle || "Untitled";
  }, [conversationTitle, currentTaskName, messages]);

  const displayTitle = derivedTitle;

  // ── Render ─
  return (
    <div
      style={{
        borderBottom: "1px dashed var(--border-color)",
        backgroundColor: "var(--primary-bg)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── Wrapper: padding chung cho cả 2 rows ── */}
      <div
        style={{
          padding: "11px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        {/* ── Badge icon chung cho row 1 + row 2 ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            minWidth: 0,
          }}
        >
          <BadgeIcon src={faviconUrl} />
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            {/* ── Row 1: title | [Search] [3-dot] ── */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                minWidth: 0,
              }}
            >
              {/* title */}
              <span
                title={displayTitle}
                style={{
                  flex: agentBadge ? "0 1 auto" : 1,
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "var(--primary-text)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  minWidth: 0,
                }}
              >
                {displayTitle}
              </span>
              {agentBadge && (
                <span
                  style={{
                    flexShrink: 0,
                    padding: "1px 6px",
                    borderRadius: "4px",
                    fontSize: "10px",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: ".06em",
                    color: agentBadge.color,
                    background: `color-mix(in srgb, ${agentBadge.color} 16%, transparent)`,
                  }}
                >
                  {agentBadge.label}
                </span>
              )}
            </div>

            {/* ── Row 2: provider/model · email (1 dòng, ellipsis ở cuối width) ── */}
            <div
              style={{
                marginTop: "-3px",
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                fontSize: "11px",
                color: "var(--secondary-text)",
              }}
            >
              <span>
                {displayedModel?.providerId || "?"}/
                {displayedModel?.id || "chat"}
              </span>
              {currentAccount?.email && (
                <span
                  title={currentAccount.email}
                  style={{ marginLeft: "6px", fontStyle: "italic" }}
                >
                  {currentAccount.email}
                </span>
              )}
            </div>
          </div>

          {/* 3-dot: giữa 2 dòng, cùng cấp BadgeIcon */}
          <ConversationMenu
            onCopyAsMarkdown={onCopyAsMarkdown}
            onCopyAsJson={onCopyAsJson}
            onDelete={onDeleteConversation}
            onExportAsJson={onExportAsJson}
            onSearch={() => {
              setIsSearchOpen((v) => !v);
              if (isSearchOpen) setSearchQuery("");
            }}
          />
        </div>
        {/* end row 2 */}

        {/* ── Row 3: stats | Sub-agent ── */}
        <StatsRow
          chatTokens={chatTokens}
          chatRequests={chatRequests}
          dayTokens={dayTokens}
          dayRequests={dayRequests}
          usageNum={usageNum}
          usageColor={usageColor}
          currentTotalTokenConv={currentTotalTokenConv}
          maxTotalTokenConv={maxTotalTokenConv}
        />
      </div>
      {/* end wrapper */}
    </div>
  );
};

// ─── Container ──────────────────────────────────────────────────────────
interface ChatHeaderContainerProps {
  session: ChatSessionState;
  displayedModel: any;
  ui: ReturnType<typeof useChatUIState>;
  onBack: (contentToReturn?: string) => void;
}

const ChatHeader: React.FC<ChatHeaderContainerProps> = ({
  session,
  displayedModel,
  ui,
  onBack,
}) => {
  const { messages, parsedMessages, currentConversationId } = session;

  const contextUsage = useContextUsage(messages);
  const chatStats = useConversationTokenStats(
    messages,
    session.providers,
    session.currentModel?.providerId,
  );

  const workflowAgents = useWorkflowStore((s) => s.agents);
  const workflowAgent = useMemo(
    () =>
      isOrchestratorAgent(session.workflowAgentId)
        ? ORCHESTRATOR_AGENT
        : session.workflowAgentId
          ? workflowAgents.find((a) => a.id === session.workflowAgentId)
          : undefined,
    [workflowAgents, session.workflowAgentId],
  );
  const isSubAgent = !!workflowAgent && !isOrchestratorAgent(workflowAgent.id);

  const currentTaskName = useMemo(() => {
    for (let i = parsedMessages.length - 1; i >= 0; i--) {
      const msg = parsedMessages[i];
      if (msg.isCancelled) continue;
      if (msg.role === "user") break;
      if (msg.role === "assistant" && msg.parsed.taskName)
        return msg.parsed.taskName;
    }
    return null;
  }, [parsedMessages]);

  const {
    handleCopyAsMarkdown,
    handleCopyAsJson,
    handleExportAsJson,
    handleDeleteConversation,
  } = useConversationMenuActions({
    messages,
    currentConversationId,
    conversationTitle: session.conversationTitle,
    onBack,
  });

  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <>
      <ChatHeaderView
        displayedModel={displayedModel}
        currentAccount={session.currentAccount}
        setCurrentAccount={session.setCurrentAccount}
        messages={messages}
        conversationTitle={
          isSubAgent ? workflowAgent.name : session.conversationTitle
        }
        agentBadge={
          workflowAgent
            ? {
                label: workflowAgent.type,
                color: AGENT_REGISTRY[workflowAgent.type]?.color,
              }
            : undefined
        }
        currentConversationId={currentConversationId}
        currentTaskName={currentTaskName}
        contextUsage={contextUsage}
        chatTokens={chatStats.tokens}
        chatRequests={chatStats.requests}
        isSearchOpen={ui.isSearchOpen}
        setIsSearchOpen={ui.setIsSearchOpen}
        searchQuery={ui.searchQuery}
        setSearchQuery={ui.setSearchQuery}
        onCopyAsMarkdown={handleCopyAsMarkdown}
        onCopyAsJson={handleCopyAsJson}
        onDeleteConversation={() => setConfirmDelete(true)}
        onExportAsJson={handleExportAsJson}
      />
      <DeleteAgentConfirmDrawer
        open={confirmDelete}
        icon={<span className="codicon codicon-trash" />}
        title="Delete conversation?"
        description="This conversation will be permanently deleted."
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          handleDeleteConversation();
        }}
      />
    </>
  );
};

export default ChatHeader;
