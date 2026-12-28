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
import { getToolActionStatus } from "../../../utils/tool_action_status.util";
import React from "react";

// ── Constants ──
import { getToolLabel } from "../../../registries/tool_catalog";

// ── Types ──
import { BaseRendererProps } from "../../../types/tool/renderer.types";

// ── Components ──
import { ToolCallItem } from "../../../components/chatbody/toolcallitem/ToolCallItem";
import { AnimatePresence, motion } from "motion/react";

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
  const { actionId, isError, output } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
  });

  const mainParam = action.params.skill_id || "";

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
      <ToolCallItem
        toolType="read_skill"
        name={getToolLabel('read_skill')}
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
          <AnimatePresence initial={false}>{!isCollapsed && (<motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: "hidden" }}>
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
          </motion.div>)}</AnimatePresence>
        )}
      </ToolCallItem>
    </div>
  );
};