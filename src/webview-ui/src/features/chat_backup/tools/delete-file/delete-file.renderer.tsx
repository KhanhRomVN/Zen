import React from "react";

// SERVICES
import { extensionService } from "@/shared/platform/extension.service";

// CONSTANTS
import { getToolLabel } from "@/features/chat_backup/constants/chat.constants";
import { TOOL_REGISTRY } from "../tool.registry";

// TYPES
import {
  getDisplayPath,
  collectConvFilePaths,
  getNextUserMessage,
} from "../../utils/renderer_utils.util";
import { BaseRendererProps } from "@/features/chat/types/renderer.types";

// UTILS
import { getFilename } from "@/features/chat/utils/tool_utils.util";

// ICONS
import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// COMPONENTS

import ErrorBlock from "../error/ErrorBlock";
import { ToolRow } from "../shared/tool-row";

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
        name={getToolLabel(TOOL_REGISTRY.deleteFile.id)}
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