/**
 * ------------------------------------------------------------------
 * Delete Agent Renderer
 * ------------------------------------------------------------------
 * Render tool delete_agent: agent bị xóa và trạng thái.
 *
 * Main features:
 * - DeleteAgentRenderer : Render tool delete_agent
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from "react";

// ── Constants ──
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
import { TOOL_IDS } from "../tool-ids";

// ── Stores ──
import { useWorkflowStore } from "@/features/chat/stores/workflow.store";

// ── Types ──
import { BaseRendererProps } from "@/features/chat/types/tool/renderer.types";

// ── Utils ──
import { getNextUserMessage } from "@/features/chat/utils/renderer.util";

// ── Components ──
import ErrorBlock from "../error/ErrorBlock";
import { humanizeAgentId } from "../shared/agent-card";
import { ToolRow } from "../shared/tool-row";

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer cho tool delete_agent.
 * Dòng 1: badge + tool label + tên agent. Dòng 2: loại · trạng thái xóa.
 */
export const DeleteAgentRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
}) => {
  const { agent_id: agentId = "", _validationError: validationError } =
    action.params || {};

  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output = outputEntry?.output || "";
  const isError =
    !!outputEntry?.isError || !!validationError;
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  const isCompleted =
    !!outputEntry || isActionClicked || isError || !!nextUserMessage;
  const isDeleting = isActionClicked && !outputEntry;
  const isDeleted = isCompleted && !isError && !isDeleting;

  const target = useWorkflowStore((s) => s.agents.find((a) => a.id === agentId));
  const targetName = target?.name ?? (humanizeAgentId(agentId) || "unknown");

  const status = isError
    ? "Delete failed"
    : isDeleting
      ? "Deleting"
      : isDeleted
        ? "Deleted"
        : "Pending deletion";

  const tone = isError ? "error" : isDeleted ? "danger" : "pending";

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
        toolIcon="agent-delete"
        name={getToolLabel(TOOL_IDS.DELETE_AGENT)}
        value={targetName}
        subText={[target?.type, status].filter(Boolean).join(" · ")}
        tone={tone}
        isPartial={isDeleting}
      >
        {isError && (
          <ErrorBlock
            content={output || validationError || "Delete agent failed"}
            compact={true}
            maxHeight="300px"
          />
        )}
      </ToolRow>
    </div>
  );
};