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
import { TOOL_IDS } from "../tool-ids";
import React from "react";

// ── Hooks ──

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Constants ──
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
// ── Types ──

// ── Utils ──
import {
  getNextUserMessage,
} from "../../utils/renderer.util";

// ── UI ──
import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──
import { ToolRow } from "../shared/tool-row";
import ErrorBlock from "../error/ErrorBlock";
import { MergedRendererProps } from "@/features/chat/types/tool/renderer.types";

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
  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath = action.params.file_path || action.params.path || "";
  const displayName = rawPath ? rawPath.split("/").pop() || rawPath : "";

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || "" : "";

  const linesCount = action.params.content?.split("\n").length || 0;

  const isCompleted = Boolean(
    !isPartial &&
    (!!isActionClicked ||
      isError ||
      !!toolOutputs?.[actionId] ||
      !!nextUserMessage),
  );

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
      <ToolRow
        toolIcon="write"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel(TOOL_IDS.WRITE_TO_FILE)}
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
      />

      {/* Show error message when there's an error */}
      {!isPartial && (hasValidationError || isError) && (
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
