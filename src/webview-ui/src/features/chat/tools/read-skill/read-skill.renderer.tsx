/**
 * ------------------------------------------------------------------
 * Read Skill Renderer
 * ------------------------------------------------------------------
 * Render tool read_skill: skill_id, trạng thái và output có thể thu gọn.
 *
 * Main features:
 * - ReadSkillRenderer : Render tool read_skill
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from "react";

// ── Constants ──
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import { BaseRendererProps } from "@/features/chat/types/tool/renderer.types";

// ── Components ──
import { ToolRow } from "../shared/tool-row";
import { Reveal } from "../shared/reveal";

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer cho tool read_skill (SKILL marketplace).
 * Dòng 1: badge + tool label + skill_id. Dòng 2: trạng thái. Có thể collapse output.
 */
export const ReadSkillRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(true);
  const actionId = `${messageId}-action-${actionIndex}`;

  const mainParam = action.params.skill_id || "";

  const isError = !!toolOutputs?.[actionId]?.isError;
  const output = toolOutputs?.[actionId]?.output || "";
  const hasResult = isActionClicked || !!toolOutputs?.[actionId];

  const tone = isError ? "error" : hasResult ? "success" : "pending";
  const subText = isError
    ? "Read skill failed"
    : hasResult
      ? `${output.split("\n").length} lines`
      : "Pending approval";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        paddingBottom: "4px",
        marginBottom: isLastItemInList ? "0" : "2px",
      }}
    >
      <ToolRow
        toolIcon="skill"
        name={getToolLabel(TOOL_IDS.READ_SKILL)}
        value={mainParam}
        subText={subText}
        tone={tone}
        tooltip={mainParam}
        onClick={hasResult ? () => setIsCollapsed((v) => !v) : undefined}
        trailing={
          hasResult ? (
            <span
              className={`codicon codicon-chevron-${isCollapsed ? "right" : "down"}`}
              style={{ fontSize: "10px", opacity: 0.5 }}
            />
          ) : undefined
        }
      >
        {hasResult && (
          <Reveal open={!isCollapsed}>
          <div
            style={{
              padding: "10px 12px",
              fontFamily: "var(--vscode-editor-font-family, monospace)",
              fontSize: "12px",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              color: isError
                ? "var(--vscode-errorForeground)"
                : "var(--vscode-foreground, #cccccc)",
              maxHeight: "320px",
              overflowY: "auto",
            }}
          >
            {output || "(no output)"}
          </div>
          </Reveal>
        )}
      </ToolRow>
    </div>
  );
};