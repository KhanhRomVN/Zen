import { extensionService } from "@/shared/platform/extension.service";
/**
 * ------------------------------------------------------------------
 * LatestSession
 * ------------------------------------------------------------------
 * Hiển thị hội thoại gần nhất ngay trên composer của Home.
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ─
import React from "react";

// ── Components ──
import { HistoryCard } from "@/features/history/history.exports";

// ── Types ──
import type { ConversationItem } from "@/features/history/history.exports";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface LatestSessionProps {
  conversations: ConversationItem[];
  isLoading: boolean;
  onLoadConversation?: (
    conversationId: string,
    tabId: number,
    folderPath: string | null,
  ) => void;
  providerFavicons?: Record<string, string>;
  onViewAll?: () => void;
}

// ─── Component ──────────────────────────────────────────────────────────
const LatestSession: React.FC<LatestSessionProps> = ({
  conversations,
  isLoading,
  onLoadConversation,
  providerFavicons,
  onViewAll,
}) => {
  // ── Derived ──
  const formatDate = (ts: number): string => {
    const d = new Date(ts);
    return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1)
      .toString()
      .padStart(2, "0")}/${d.getFullYear()}`;
  };

  // ── Handlers ──
  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const hostApi = extensionService;
    if (hostApi) {
      hostApi.postMessage({ command: "deleteConversation", conversationId: id });
    }
  };

  const getTime = (c: ConversationItem) =>
    c.lastModified || c.timestamp || c.createdAt || 0;

  const formatAgo = (ts: number): string => {
    const minutes = Math.floor((Date.now() - ts) / 60000);
    if (minutes < 1) return "just now";
    const [value, unit] =
      minutes < 60
        ? [minutes, "minute"]
        : minutes < 1440
          ? [Math.floor(minutes / 60), "hour"]
          : [Math.floor(minutes / 1440), "day"];
    return `${value} ${unit}${value === 1 ? "" : "s"} ago`;
  };

  const latest = conversations
    .filter((item) => !!item.modelId)
    .sort((a, b) => getTime(b) - getTime(a))[0];

  if (isLoading) return null;

  // ── Render ─
  return (
    <div style={{ boxSizing: "border-box" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "6px",
          fontSize: "12.5px",
          color: "var(--vscode-descriptionForeground, #888)",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span style={{ fontWeight: 600 }}>Latest session</span>
          {latest && (
            <>
              <span
                style={{
                  width: "4px",
                  height: "4px",
                  borderRadius: "50%",
                  backgroundColor: "currentColor",
                }}
              />
              <span>{formatAgo(getTime(latest))}</span>
            </>
          )}
        </span>
        <button
          type="button"
          onClick={onViewAll}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            cursor: "pointer",
            font: "inherit",
            color: "var(--vscode-textLink-foreground, #3b82f6)",
          }}
        >
          View all
        </button>
      </div>

      {latest ? (
        <div
          style={{
            backgroundColor: "var(--vscode-editor-background, #1e1e1e)",
            borderRadius: "8px",
          }}
        >
          <HistoryCard
            item={latest}
            onClick={() =>
              onLoadConversation?.(latest.id, latest.tabId, latest.folderPath)
            }
            onDelete={handleDelete}
            formatDate={formatDate}
            providerFavicons={providerFavicons}
          />
        </div>
      ) : (
        <div
          style={{
            fontSize: "11px",
            color: "var(--vscode-disabledForeground)",
          }}
        >
          No recent chats
        </div>
      )}
    </div>
  );
};

export default LatestSession;