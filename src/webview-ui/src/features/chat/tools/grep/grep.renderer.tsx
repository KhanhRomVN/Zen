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
import React from "react";

// ── Constants ──
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import { BaseRendererProps } from "@/features/chat/types/tool/renderer.types";

// ── Utils ──
import {
  collectConvFilePaths,
  getDisplayPath,
  getNextUserMessage,
} from "../../utils/renderer.util";

// ── Components ──
import GrepBlock from "./GrepBlock";
import { ToolRow } from "../shared/tool-row";

// ─── Component ───────────────────────────────────────────────────────────────

export const GrepRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  conversationId,
  isDisplayOnly = false,
}) => {
  const [isGrepCollapsed, setIsGrepCollapsed] = React.useState(true);
  const actionId = `${messageId}-action-${actionIndex}`;
  const allPaths = React.useMemo(
    () => collectConvFilePaths(allMessages || []),
    [allMessages],
  );

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || "" : "";

  const grepValidationError = action.params._validationError;
  const grepCompleted = Boolean(
    isActionClicked ||
      isError ||
      !!grepValidationError ||
      !!toolOutputs?.[actionId] ||
      !!nextUserMessage,
  );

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
      <ToolRow
        toolIcon="grep"
        name={getToolLabel(TOOL_IDS.GREP)}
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
        conversationId={conversationId}
        allMessages={allMessages}
        isCollapsed={isGrepCollapsed}
        onToggleCollapse={() => setIsGrepCollapsed((v) => !v)}
      />
      </ToolRow>
    </div>
  );
};