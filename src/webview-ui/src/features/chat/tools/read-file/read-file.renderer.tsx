/**
 * ------------------------------------------------------------------
 * Read File Renderer
 * ------------------------------------------------------------------
 * Render tool read_file: hiển thị file đã đọc, trạng thái và lỗi.
 *
 * Main features:
 * - ReadFileRenderer : Render tool read_file
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from "react";

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Constants ──
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import { BaseRendererProps } from "@/features/chat/types/tool/renderer.types";

// ── Utils ──
import { getNextUserMessage } from "../../utils/renderer.util";

// ── UI ──

import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──
import ErrorBlock from "../error/ErrorBlock";
import { ToolRow } from "../shared/tool-row";

// ─── Component ───────────────────────────────────────────────────────────────

export const ReadFileRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  isDisplayOnly = false,
}) => {
  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath =
    action.params.file_path || action.params.path || action.params.symbol || "";
  const displayName = rawPath ? rawPath.split("/").pop() || rawPath : "";
  const label = getToolLabel(TOOL_IDS.READ_FILE);

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || "" : "";

  const outputContent = toolOutputs?.[actionId]?.output || "";
  const hasOutput = outputContent && outputContent.trim().length > 0;

  const isCompleted = Boolean(
    !!isActionClicked || isError || hasOutput || !!nextUserMessage,
  );

  let lineRangeText: string | null = null;
  const startLine = action.params.start_line || action.params.startLine;
  const endLine = action.params.end_line || action.params.endLine;

  if (
    startLine !== undefined &&
    endLine !== undefined &&
    startLine > 0 &&
    endLine > 0
  ) {
    lineRangeText = `L${startLine} - L${endLine}`;
  } else if (startLine !== undefined && startLine > 0) {
    lineRangeText = `L${startLine}+`;
  } else if (endLine !== undefined && endLine > 0) {
    lineRangeText = `L1 - L${endLine}`;
  } else if (isCompleted && outputContent) {
    lineRangeText = `L1 - L${outputContent.split("\n").length}`;
  }

  const openFile = () => {
    if (rawPath) {
      extensionService.postMessage({ command: "openFile", path: rawPath });
    }
  };

  const tone = isError
    ? "error"
    : isDisplayOnly || isCompleted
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
        toolIcon="read"
        fileIcon={getFileIconPath(rawPath)}
        name={label}
        value={displayName}
        // ASSUMED: badge số dòng nằm ở mép phải dòng 1
        trailing={
          lineRangeText && (
            <span
              style={{
                padding: "1px 6px",
                borderRadius: "4px",
                fontSize: "10.5px",
                color: "#569cd6",
                background: "color-mix(in srgb, #569cd6 18%, transparent)",
              }}
            >
              {lineRangeText}
            </span>
          )
        }
        branch
        subPath={rawPath || undefined}
        onSubPathClick={openFile}
        tone={tone}
        tooltip={rawPath}
        onClick={openFile}
        onValueClick={openFile}
      >
        {isError && errorMessage && (
          <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
        )}
      </ToolRow>
    </div>
  );
};