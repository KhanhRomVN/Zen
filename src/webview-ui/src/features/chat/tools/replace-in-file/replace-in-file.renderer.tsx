import { TOOL_REGISTRY } from "../tool.registry";
import React from "react";

// HOOKS

// SERVICES
import { extensionService } from "@/shared/platform/extension.service";

// CONSTANTS
import {

  TOOL_ACTION_TYPES,
} from "@/features/chat/constants/chat.constants";
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";

// TYPES
import { MergedRendererProps } from "@/features/chat/types/renderer.types";

// UTILS
import {
  collectConvFilePaths,
  getNextUserMessage,
} from "../../utils/renderer_utils.util";
import { parseDiff, DiffHighlight } from "@/features/chat/utils/diff_utils.util";

// ICONS
import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// COMPONENTS
import { ToolRow } from "../shared/tool-row";
import ErrorBlock from "../error/ErrorBlock";
import { CodeBlock } from "@/shared/components/CodeBlock";

// Helper: map file extension to language for CodeBlock header
const getLanguageFromPath = (filePath: string): string | undefined => {
  const ext = filePath.split(".").pop()?.toLowerCase();
  if (!ext) return undefined;
  const extToLang: Record<string, string> = {
    ts: "typescript",
    tsx: "tsx",
    js: "javascript",
    jsx: "jsx",
    py: "python",
    java: "java",
    cpp: "cpp",
    c: "c",
    go: "go",
    rs: "rust",
    rb: "ruby",
    php: "php",
    swift: "swift",
    kt: "kotlin",
    html: "html",
    css: "css",
    scss: "scss",
    json: "json",
    yaml: "yaml",
    yml: "yml",
    xml: "xml",
    md: "markdown",
    sql: "sql",
    sh: "shell",
    bash: "shell",
    ps1: "powershell",
    dockerfile: "dockerfile",
  };
  return extToLang[ext];
};

export const ReplaceInFileRenderer: React.FC<MergedRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isActiveGroup,
  isLastMessage,
  isLastItemInList,
  toolOutputs,
  allMessages,
  onToolClick,
  mergedItems,
  conversationId,
  rejectedActions,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(true);


  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath = action.params.file_path || action.params.path || "";
  const displayName = rawPath ? rawPath.split("/").pop() || rawPath : "";

  const allPaths = React.useMemo(
    () => collectConvFilePaths(allMessages || []),
    [allMessages],
  );

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;

  // Use originalError if available (preserved from validation), otherwise use current output
  const errorMessage = isError
    ? toolOutputs?.[actionId]?.originalError ||
      toolOutputs?.[actionId]?.output ||
      ""
    : "";


  // Calculate diff stats
  let diffStats: { added: number; removed: number } | null = null;

  if (action.params.diff) {
    const stats = parseDiff(action.params.diff).stats;
    diffStats = { added: stats.added, removed: stats.removed };
  } else {
    // Use ?? instead of || so that an intentionally-empty string ("") is
    // preserved rather than being coerced to the alternate key's value or
    // undefined. An empty <new_content></new_content> is a valid deletion
    // and must still produce diff stats (+0 -N).
    const oldContent = action.params.old_content ?? action.params.old_str;
    const newContent = action.params.new_content ?? action.params.new_str;

    if (oldContent !== undefined && newContent !== undefined) {
      const oldLines = String(oldContent).split("\n");
      const newLines = String(newContent).split("\n");

      diffStats = {
        added: newLines.length,
        removed: oldLines.length,
      };
    } else {
      console.warn("[ReplaceInFileRenderer] No diff data available:", {
        filePath: rawPath,
        hasParams: !!action.params,
        paramKeys: Object.keys(action.params || {}),
        oldContentUndefined: oldContent === undefined,
        newContentUndefined: newContent === undefined,
      });
    }
  }

  // Handle merged items
  if (mergedItems && mergedItems.length > 1) {
    let totalAdded = 0,
      totalRemoved = 0;
    mergedItems.forEach(({ action: a }) => {
      if (a.type === TOOL_REGISTRY.replaceInFile.id && a.params.diff) {
        const s = parseDiff(a.params.diff).stats;
        totalAdded += s.added;
        totalRemoved += s.removed;
      }
    });
    if (totalAdded > 0 || totalRemoved > 0) {
      diffStats = { added: totalAdded, removed: totalRemoved };
    }
  }

  const isCompleted = Boolean(
    !isPartial &&
    (!!isActionClicked ||
      isError ||
      !!toolOutputs?.[actionId] ||
      !!nextUserMessage),
  );

  // Get version from toolOutputs - check merged items too
  const toolOutput = toolOutputs?.[actionId];
  let version = toolOutput?.version;

  // If no version found and we have merged items, check their outputs
  if (!version && mergedItems && mergedItems.length > 1) {
    for (const item of mergedItems) {
      const itemActionId = `${messageId}-action-${item.index}`;
      const itemOutput = toolOutputs?.[itemActionId];
      if (itemOutput?.version) {
        version = itemOutput.version;
        break;
      }
    }
  }


  const shouldHideContent = false;

  // Check if action has validation error
  const hasValidationError = !!action.isError;

  // Check if action has been rejected (to hide error UI after rejection)
  const isRejected = rejectedActions?.has(actionId);

  const openDiff = () => {
    if (!rawPath) return;
    extensionService.postMessage({
      command: "openFileDiff",
      filePath: rawPath,
      oldContent: action.params.old_content || action.params.old_str || "",
      newContent: action.params.new_content || action.params.new_str || "",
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
        toolIcon="edit"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel(TOOL_REGISTRY.replaceInFile.id)}
        value={displayName}
        branch
        subPath={rawPath}
        onSubPathClick={() =>
          extensionService.postMessage({ command: "openFile", path: rawPath })
        }
        subText={
          diffStats && (diffStats.added > 0 || diffStats.removed > 0) ? (
              <>
                <span style={{ color: "var(--vscode-gitDecoration-addedResourceForeground)" }}>
                  +{diffStats.added}
                </span>{" "}
                <span style={{ color: "var(--vscode-gitDecoration-deletedResourceForeground)" }}>
                  -{diffStats.removed}
                </span>
                {version && isCompleted ? ` · #${version}` : ""}
              </>
          ) : undefined
        }
        tone={isError ? "error" : isCompleted ? "success" : "pending"}
        tooltip={rawPath}
        onClick={openDiff}
        onValueClick={openDiff}
      >


      {/* Show error message when there's an error */}
      {!isPartial && (hasValidationError || isError) && !isRejected && (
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
      </ToolRow>


    </div>
  );
};
