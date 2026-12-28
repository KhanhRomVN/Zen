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
import { getToolActionStatus } from "../../../utils/tool_action_status.util";
import type { ToolAction } from "../../../types/chat/response.types";
import { getToolDef } from "../../../registries/tool_catalog";
import React from "react";

// ── Services ──

import { extensionService } from "@/shared/platform/extension.service";

// ── Constants ──
import { getToolLabel } from "../../../registries/tool_catalog";

// ── Types ──
import {
  getDisplayPath,
  collectConvFilePaths,
} from "../../../utils/renderer.util";
import { BaseRendererProps } from "../../../types/tool/renderer.types";

// ── Utils ──

// ── UI ──
import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──

import ErrorBlock from "../../../blocks/error/ErrorBlock";
import { ToolCallItem } from "../../../components/chatbody/toolcallitem/ToolCallItem";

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
  const { actionId, isError, errorMessage, nextUserMessage, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    allMessages,
  });


  const rawPath =
    action.params.file_path ||
    action.params.folder_path ||
    action.params.path ||
    getFilename(action);

  const allPaths = React.useMemo(
    () => collectConvFilePaths(allMessages || []),
    [allMessages],
  );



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
      <ToolCallItem
        toolType="delete_file"

        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel('delete_file')}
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
      </ToolCallItem>


    </div>
  );
};

// ─── Functions ──────────────────────────────────────────────────────────
/**
 * Returns a short display name for an action — the filename for file tools,
 * or a truncated command string for run_command.
 */
const getFilename = (action: ToolAction): string => {
  const summaryParam = getToolDef(action.type)?.summaryParam;
  if (summaryParam) {
    const cmd = action.params[summaryParam] || action.params.text || "";
    return cmd.length > 50 ? cmd.substring(0, 50) + "..." : cmd;
  }
  const path =
    action.params.file_path ||
    action.params.folder_path ||
    action.params.path ||
    "";
  return path.split("/").pop() || path || "";
};
