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
import React from "react";

// ── Constants ──
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";

// ── Stores ──
import { useWorkflowStore } from "@/features/chat/stores/workflow.store";

// ── Types ──
import { USER_ID, type AgentType } from "@/features/chat/types/agent/agents.types";
import { AGENT_TYPE_COLORS } from "@/features/chat/constants/agents.constants";
import { BaseRendererProps } from "@/features/chat/types/tool/renderer.types";

// ── Utils ──
import { getFaviconUrl } from '@/shared/utils/favicon.util';
import { ProviderConnectionTypeStore } from '@/features/chat/stores/provider_connection_type.store';

// ── Components ──
import { humanizeAgentId, useAgentConfigInfo } from "../shared/agent-card";
import { ToolRow } from "../shared/tool-row";
import { Reveal } from "../shared/reveal";
import { TOOL_IDS } from "@/features/chat/tools/tool-ids";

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
      : (sender?.name ?? (humanizeAgentId(from) || "unknown"));

  const detailText = [
    pending ? "Queued" : undefined,
    [info.providerId, info.modelId].filter(Boolean).join(" / "),
    info.email,
  ]
    .filter(Boolean)
    .join(" · ");
  const subText =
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
    ) : undefined;
  const typeColor =
    (sender?.type && AGENT_TYPE_COLORS[sender.type as AgentType]) ||
    "var(--vscode-descriptionForeground)";
  const valueNode = (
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
  );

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
      <ToolRow
        toolIcon="mail-receive"
        name={getToolLabel(TOOL_IDS.RECEIVE_MESSAGE)}
        value={valueNode}
        subText={subText}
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
          <Reveal open={!isCollapsed}>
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
          </Reveal>
        )}
      </ToolRow>
    </div>
  );
};

export const ReceiveMessageRenderer: React.FC<BaseRendererProps> = ({
  action,
}) => {
  const { from = "", body = "", dim } = action.params || {};
  return <ReceiveMessageRow from={from} body={body} dim={dim} />;
};