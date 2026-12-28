/**
 * ------------------------------------------------------------------
 * Send Message Renderer
 * ------------------------------------------------------------------
 * Render tool send_message: agent nhận, thông tin model và nội dung tin nhắn.
 *
 * Main features:
 * - SendMessageRenderer : Render tool send_message
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { AGENT_REGISTRY } from "../../agents/agent.registry";
import { getFaviconUrl } from "@/shared/utils/favicon.util";
import { ProviderConnectionTypeStore } from "../../stores/provider_connection_type.store";
import { getToolActionStatus } from "../../utils/tool_action_status.util";
import React from "react";

// ── Constants ──
import { getToolLabel } from "../../registries/tool_catalog";

// ── Stores ──
import { useWorkflowStore } from "../../stores/workflow.store";

// ── Types ──
import type { AgentType } from "../../types/agent/agents.types";
import { BaseRendererProps } from "../../types/tool/renderer.types";

// ── Utils ──

// ── Components ──
import ErrorBlock from "../../blocks/error/ErrorBlock";
import { useAgentConfigInfo } from "../../hooks/workflow/useAgentConfigInfo";

import { ToolCallItem } from "../../components/chatbody/toolcallitem/ToolCallItem";
import { AnimatePresence, motion } from "motion/react";

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer cho tool send_message.
 * Dòng 1: badge + tool label + tên agent nhận. Dòng 2: loại · provider/model · email. Nội dung tin nhắn bên dưới.
 */
export const SendMessageRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
}) => {
  const {
    agent_id: agentId = "",
    message = "",
    delay_seconds: delaySeconds = 0,
    _validationError: validationError,
  } = action.params || {};

  const { outputEntry, output, isError, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    validationError,
    allMessages,
  });
  const isSending = isActionClicked && !outputEntry;

  const target = useWorkflowStore((s) => s.agents.find((a) => a.id === agentId));
  const info = useAgentConfigInfo(agentId);
  const targetName = target?.name ?? (agentId || "unknown");

  const detailText = [
    isSending ? "Sending" : undefined,
    [info.providerId, info.modelId].filter(Boolean).join(" / "),
    info.email,
  ]
    .filter(Boolean)
    .join(" · ");
  const typeColor =
    AGENT_REGISTRY[target?.type as AgentType]?.color ??
    "var(--vscode-descriptionForeground)";

  const tone = isError ? "error" : isCompleted ? "success" : "pending";
  const [isCollapsed, setIsCollapsed] = React.useState(true);
  const canToggle = !isError && typeof message === "string" && message.length > 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        paddingBottom: "4px",
        marginBottom: isLastItemInList ? "0" : "2px",
      }}
    >
      <ToolCallItem
        toolType="send_message"
        name={getToolLabel('send_message')}
        value={
          <>
            <span style={{ color: "var(--secondary-text)" }}>to </span>
            <span style={{ color: "var(--primary-text)", fontWeight: 600 }}>{targetName}</span>
            {target?.type && (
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
                {target.type}
              </span>
            )}
            {Number(delaySeconds) > 0 && (
              <span style={{ marginLeft: 8, fontSize: 11, color: "var(--secondary-text)" }}>
                in {delaySeconds}s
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
        tone={tone}
        isPartial={isSending}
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
        {isError && (
          <ErrorBlock
            content={output || validationError || "Send message failed"}
            compact={true}
            maxHeight="300px"
          />
        )}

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
            {message}
          </div>
          </motion.div>)}</AnimatePresence>
        )}
      </ToolCallItem>
    </div>
  );
};