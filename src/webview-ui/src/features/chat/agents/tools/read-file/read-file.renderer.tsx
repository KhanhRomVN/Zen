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
import { getToolActionStatus } from "../../../utils/tool_action_status.util";
import React from "react";

// ── Services ──

import { extensionService } from "@/shared/platform/extension.service";

// ── Constants ──
import { getToolLabel } from "../../../registries/tool_catalog";

// ── Types ──
import { BaseRendererProps } from "../../../types/tool/renderer.types";

// ── Utils ──

// ── UI ──

import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──
import ErrorBlock from "../../../blocks/error/ErrorBlock";
import { ToolCallItem } from "../../../components/chatbody/toolcallitem/ToolCallItem";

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
  const { actionId, isError, errorMessage, nextUserMessage } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    allMessages,
  });

  const rawPath =
    action.params.file_path || action.params.path || action.params.symbol || "";
  const displayName = rawPath ? rawPath.split("/").pop() || rawPath : "";
  const label = getToolLabel('read_file');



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
      <ToolCallItem
        toolType="read_file"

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
      </ToolCallItem>
    </div>
  );
};