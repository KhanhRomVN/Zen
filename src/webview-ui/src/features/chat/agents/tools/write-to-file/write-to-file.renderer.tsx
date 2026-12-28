/**
 * ------------------------------------------------------------------
 * Write To File Renderer
 * ------------------------------------------------------------------
 * Render tool write_to_file: nội dung file ghi và trạng thái.
 *
 * Main features:
 * - WriteToFileRenderer : Render tool write_to_file
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { getToolActionStatus } from "../../../utils/tool_action_status.util";
import React from "react";

// ── Hooks ──

// ── Services ──

import { extensionService } from "@/shared/platform/extension.service";

// ── Constants ──
import { getToolLabel } from "../../../registries/tool_catalog";
// ── Types ──

// ── Utils ──
import {
  } from "../../../utils/renderer.util";

// ── UI ──
import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──
import { ToolCallItem } from "../../../components/chatbody/toolcallitem/ToolCallItem";
import ErrorBlock from "../../../blocks/error/ErrorBlock";
import { MergedRendererProps } from "../../../types/tool/renderer.types";

// ─── Component ───────────────────────────────────────────────────────────────

export const WriteToFileRenderer: React.FC<MergedRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
}) => {
  const { isError, errorMessage, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    allMessages,
  });

  const rawPath = action.params.file_path || action.params.path || "";
  const displayName = rawPath ? rawPath.split("/").pop() || rawPath : "";




  const linesCount = action.params.content?.split("\n").length || 0;


  // Check if action has validation error
  const hasValidationError = !!action.isError;

  const openWrite = () => {
    if (!rawPath) return;
    extensionService.postMessage({
      command: "openWriteToFile",
      filePath: rawPath,
      content: action.params.content || "",
    });
  };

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
        toolType="write_to_file"

        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel('write_to_file')}
        value={displayName}
        branch
        subPath={rawPath}
        onSubPathClick={() =>
          extensionService.postMessage({ command: "openFile", path: rawPath })
        }
        subText={
          linesCount > 0
            ? `+${linesCount} ${linesCount === 1 ? "line" : "lines"}`
            : undefined
        }
        tone={isError ? "error" : isCompleted ? "success" : "pending"}
        tooltip={rawPath}
        onClick={openWrite}
        onValueClick={openWrite}
      >
      </ToolCallItem>

      {/* Show error message when there's an error */}
      {(hasValidationError || isError) && (
        <ErrorBlock
          content={
            hasValidationError && action.errorMessage
              ? `Validation Error: ${action.errorMessage}`
              : isError && errorMessage
                ? errorMessage
                : "Unknown error occurred"
          }
          compact={true}
          maxHeight="300px"
        />
      )}
    </div>
  );
};
