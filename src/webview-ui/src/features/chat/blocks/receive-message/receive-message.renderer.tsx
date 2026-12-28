/**
 * ------------------------------------------------------------------
 * Receive Message Renderer
 * ------------------------------------------------------------------
 * Render tin nhắn đến từ agent khác hoặc người dùng trong workflow.
 *
 * Main features:
 * - ReceiveMessageRenderer : Render tin nhắn đến từ agent khác hoặc người dùng trong workflow
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { AGENT_REGISTRY } from "../../agents/agent.registry";
import { getFaviconUrl } from "@/shared/utils/favicon.util";
import { ProviderConnectionTypeStore } from "../../stores/provider_connection_type.store";
import React from "react";

// ── Constants ──
import { getToolLabel } from "../../registries/tool_catalog";

// ── Stores ──
import { useWorkflowStore } from "../../stores/workflow.store";

// ── Types ──
import { USER_ID, type AgentType } from "../../types/agent/agents.types";
import { BaseRendererProps } from "../../types/tool/renderer.types";

// ── Utils ──

// ── Components ──
import { useAgentConfigInfo } from "../../hooks/workflow/useAgentConfigInfo";

import { ToolCallItem } from "../../components/chatbody/toolcallitem/ToolCallItem";
import { AnimatePresence, motion } from "motion/react";

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Tool receive_message: tin nhắn đến từ agent khác (hoặc user) trong workflow.
 * Dòng 1: badge + tool label + tên người gửi. Dòng 2: loại · provider/model · email. Nội dung mở rộng khi click.
 */
export const ReceiveMessageRow: React.FC<{
  from: string;
  body: string;
  dim?: boolean;
  pending?: boolean;
}> = ({ from, body, dim, pending }) => {
  const sender = useWorkflowStore((s) => s.agents.find((a) => a.id === from));
  const info = useAgentConfigInfo(from);
  const senderName =
    from === USER_ID
      ? "You"
      : (sender?.name ?? (from || "unknown"));

  const detailText = [
    pending ? "Queued" : undefined,
    [info.providerId, info.modelId].filter(Boolean).join(" / "),
    info.email,
  ]
    .filter(Boolean)
    .join(" · ");
  const typeColor =
    AGENT_REGISTRY[sender?.type as AgentType]?.color ??
    "var(--vscode-descriptionForeground)";

  const [isCollapsed, setIsCollapsed] = React.useState(true);
  const canToggle = body.length > 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        paddingBottom: "4px",
        marginBottom: "2px",
        opacity: dim ? 0.55 : 1,
      }}
    >
      <ToolCallItem
        toolType="receive_message"
        name={getToolLabel('receive_message')}
        value={
          <>
            <span style={{ color: "var(--secondary-text)" }}>from </span>
            <span style={{ color: "var(--primary-text)", fontWeight: 600 }}>{senderName}</span>
            {sender?.type && (
              <span
                style={{
                  marginLeft: 8,
                  padding: "2px 6px",
                  borderRadius: 4,
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                  color: typeColor,
                  background: `color-mix(in srgb, ${typeColor} 16%, transparent)`,
                }}
              >
                {sender.type}
              </span>
            )}
          </>
        }
        subText={
          detailText || info.providerId ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              {info.providerId && (
                <img
                  src={getFaviconUrl(ProviderConnectionTypeStore.getWebsite(info.providerId), 64)}
                  alt=""
                  draggable={false}
                  style={{ width: 12, height: 12, borderRadius: 2, flexShrink: 0 }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
              <span>{detailText}</span>
            </span>
          ) : undefined
        }
        tone={pending ? "pending" : "success"}
        onClick={canToggle ? () => setIsCollapsed((v) => !v) : undefined}
        trailing={
          canToggle ? (
            <span
              className={`codicon codicon-chevron-${isCollapsed ? "right" : "down"}`}
              style={{ fontSize: "10px", opacity: 0.5 }}
            />
          ) : undefined
        }
      >
        {canToggle && (
          <AnimatePresence initial={false}>{!isCollapsed && (<motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: "hidden" }}>
          <div
            style={{
              padding: "6px 10px",
              maxHeight: "240px",
              overflowY: "auto",
              fontSize: "12px",
              lineHeight: 1.55,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              color: "var(--primary-text)",
            }}
          >
            {body}
          </div>
          </motion.div>)}</AnimatePresence>
        )}
      </ToolCallItem>
    </div>
  );
};

export const ReceiveMessageRenderer: React.FC<BaseRendererProps> = ({
  action,
}) => {
  const { from = "", body = "", dim } = action.params || {};
  return <ReceiveMessageRow from={from} body={body} dim={dim} />;
};