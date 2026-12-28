/**
 * ------------------------------------------------------------------
 * Grep Renderer
 * ------------------------------------------------------------------
 * Render tool grep: kết quả tìm kiếm theo file.
 *
 * Main features:
 * - GrepRenderer : Render tool grep
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { getToolActionStatus } from "../../../utils/tool_action_status.util";
import React from "react";

// ── Constants ──
import { getToolLabel } from "../../../registries/tool_catalog";

// ── Types ──
import { BaseRendererProps } from "../../../types/tool/renderer.types";

// ── Utils ──
import {
  collectConvFilePaths,
  getDisplayPath,
} from "../../../utils/renderer.util";

// ── Components ──
import GrepBlock from "./GrepBlock";
import { ToolCallItem } from "../../../components/chatbody/toolcallitem/ToolCallItem";

// ─── Component ───────────────────────────────────────────────────────────────

export const GrepRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  isDisplayOnly = false,
}) => {
  const [isGrepCollapsed, setIsGrepCollapsed] = React.useState(true);
  const { actionId, isError, errorMessage, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    allMessages,
  });
  const allPaths = React.useMemo(
    () => collectConvFilePaths(allMessages || []),
    [allMessages],
  );



  const grepValidationError = action.params._validationError;
  const grepCompleted = isCompleted || !!grepValidationError;

  const searchTerm = action.params.search_term || action.params.searchTerm || "";
  const folderPath = action.params.folder_path || action.params.folderPath || "";
  const filePath = action.params.file_path || action.params.filePath || "";
  const targetPath = folderPath || filePath || "";

  let totalMatches = 0;
  let fileCount = 0;
  if (grepCompleted) {
    const output = toolOutputs?.[actionId]?.output || "";
    const match = output.match(/total_matches="(\d+)"/);
    if (match) totalMatches = parseInt(match[1], 10);
    const fileMatch = output.match(/files="(\d+)"/);
    if (fileMatch) fileCount = parseInt(fileMatch[1], 10);
  }

  const where = targetPath ? `in ${getDisplayPath(targetPath, allPaths) || targetPath}` : "";
  const result = !grepCompleted
    ? "Pending approval"
    : totalMatches === 0 && fileCount === 0
      ? "no matches"
      : `${totalMatches} ${totalMatches === 1 ? "match" : "matches"} · ${fileCount} ${fileCount === 1 ? "file" : "files"}`;

  const tone = isError
    ? "error"
    : isDisplayOnly || grepCompleted
      ? "success"
      : "pending";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        paddingBottom: "4px",
        marginBottom: isLastItemInList ? "0" : "2px",
      }}
    >
      <ToolCallItem
        toolType="grep"
        name={getToolLabel('grep')}
        value={searchTerm}
        branch
        subText={[where, result].filter(Boolean).join(" · ")}
        tone={tone}
        tooltip={targetPath || searchTerm}
        onClick={grepCompleted ? () => setIsGrepCollapsed((v) => !v) : undefined}
        trailing={
          grepCompleted ? (
            <span
              className={`codicon codicon-chevron-${isGrepCollapsed ? "right" : "down"}`}
              style={{ fontSize: "10px", opacity: 0.5 }}
            />
          ) : undefined
        }
      >

      <GrepBlock
        action={action}
        actionId={actionId}
        toolOutputs={toolOutputs}
        isPartial={false}
        isCompleted={grepCompleted}
        isError={isError}
        errorMessage={errorMessage}
        isCollapsed={isGrepCollapsed}
      />
      </ToolCallItem>
    </div>
  );
};