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
import { getToolActionStatus } from "../../utils/tool_action_status.util";
import React from "react";

// ── Constants ──
import { getToolLabel } from "../../registries/tool_catalog";

// ── Stores ──
import { useWorkflowStore } from "../../stores/workflow.store";

// ── Types ──
import { BaseRendererProps } from "../../types/tool/renderer.types";

// ── Utils ──

// ── Components ──
import ErrorBlock from "../../blocks/error/ErrorBlock";

import { ToolCallItem } from "../../components/chatbody/toolcallitem/ToolCallItem";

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

  const { outputEntry, output, isError, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    validationError,
    allMessages,
  });
  const isDeleting = isActionClicked && !outputEntry;
  const isDeleted = isCompleted && !isError && !isDeleting;

  const target = useWorkflowStore((s) => s.agents.find((a) => a.id === agentId));
  const targetName = target?.name ?? (agentId || "unknown");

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
      <ToolCallItem
        toolType="delete_agent"
        name={getToolLabel('delete_agent')}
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
      </ToolCallItem>
    </div>
  );
};