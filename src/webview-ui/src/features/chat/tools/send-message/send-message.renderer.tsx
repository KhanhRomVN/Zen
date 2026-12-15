import React from "react";

// CONSTANTS
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
import { TOOL_REGISTRY } from "../tool.registry";

// STORES
import { useWorkflowStore } from "@/features/chat/stores/workflow.store";

// TYPES
import { BaseRendererProps } from "@/features/chat/types/renderer.types";
import {
  AGENT_TYPE_COLORS,
  type AgentType,
} from "@/features/chat/types/agents.types";

// UTILS
import { getNextUserMessage } from "@/features/chat/utils/renderer_utils.util";
import { getFaviconUrl } from "@/features/chat/utils/chat_header.util";

// COMPONENTS
import ErrorBlock from "../error/ErrorBlock";
import { humanizeAgentId, useAgentConfigInfo } from "../shared/agent-card";
import { ToolRow } from "../shared/tool-row";
import { Reveal } from "../shared/reveal";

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

  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output = outputEntry?.output || "";
  const isError =
    !!outputEntry?.isError || !!validationError || output.includes("Error -");
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  const isCompleted =
    !!outputEntry || isActionClicked || isError || !!nextUserMessage;
  const isSending = isActionClicked && !outputEntry;

  const target = useWorkflowStore((s) => s.agents.find((a) => a.id === agentId));
  const info = useAgentConfigInfo(agentId);
  const targetName = target?.name ?? (humanizeAgentId(agentId) || "unknown");

  const detailText = [
    isSending ? "Sending" : undefined,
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
            src={getFaviconUrl(info.providerId)}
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
    (target?.type && AGENT_TYPE_COLORS[target.type as AgentType]) ||
    "var(--vscode-descriptionForeground)";
  const valueNode = (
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
  );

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
      <ToolRow
        toolIcon="mail"
        name={getToolLabel(TOOL_REGISTRY.sendMessage.id)}
        value={valueNode}
        subText={subText}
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
            {message}
          </div>
          </Reveal>
        )}
      </ToolRow>
    </div>
  );
};