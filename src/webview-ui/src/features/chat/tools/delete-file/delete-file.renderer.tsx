/**
 * ------------------------------------------------------------------
 * Delete File Renderer
 * ------------------------------------------------------------------
 * Render tool delete_file: hiển thị file bị xóa và trạng thái.
 *
 * Main features:
 * - DeleteFileRenderer : Render tool delete_file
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
import {
  getDisplayPath,
  collectConvFilePaths,
  getNextUserMessage,
} from "../../utils/renderer.util";
import { BaseRendererProps } from "@/features/chat/types/tool/renderer.types";

// ── Utils ──
import { getFilename } from "@/features/chat/tools/delete-file/delete-file.util";

// ── UI ──
import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──

import ErrorBlock from "../error/ErrorBlock";
import { ToolRow } from "../shared/tool-row";

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer for delete_file tool type
 */
export const DeleteFileRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  onToolClick,
  isDisplayOnly = false,
}) => {
  const actionId = `${messageId}-action-${actionIndex}`;

  const rawPath =
    action.params.file_path ||
    action.params.folder_path ||
    action.params.path ||
    getFilename(action);

  const allPaths = React.useMemo(
    () => collectConvFilePaths(allMessages || []),
    [allMessages],
  );

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isCompleted: boolean = Boolean(
    !!isActionClicked || !!toolOutputs?.[actionId] || !!nextUserMessage,
  );

  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || "" : "";
  const hasValidationError = !!action.isError;

  const tone = isError
    ? "error"
    : isDisplayOnly || isCompleted
      ? "danger"
      : "pending";

  const subText = isError
    ? "Delete failed"
    : isDisplayOnly || isCompleted
      ? undefined
      : "Pending deletion";

  const canOpen = isError || !(isDisplayOnly || isCompleted);
  const openFile = () => {
    if (rawPath) {
      extensionService.postMessage({ command: "openFile", path: rawPath });
    }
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
        toolIcon="delete"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel(TOOL_IDS.DELETE_FILE)}
        value={getDisplayPath(rawPath, allPaths) || "..."}
        branch
        subPath={rawPath}
        onSubPathClick={canOpen ? openFile : undefined}
        subText={subText}
        tone={tone}
        tooltip={rawPath}
      >
        {isError && (
          <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
        )}
        {hasValidationError && action.errorMessage && (
          <ErrorBlock
            content={`Validation Error: ${action.errorMessage}`}
            compact={true}
            maxHeight="300px"
          />
        )}
      </ToolRow>


    </div>
  );
};