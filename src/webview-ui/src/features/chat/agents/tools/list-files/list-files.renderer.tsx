/**
 * ------------------------------------------------------------------
 * List Files Renderer
 * ------------------------------------------------------------------
 * Render tool list_files: hiển thị thư mục dạng cây.
 *
 * Main features:
 * - ListFilesRenderer : Render tool list_files
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { getToolActionStatus } from "../../../utils/tool_action_status.util";
import React from "react";

// ── Constants ──
import { getToolLabel } from "../../../registries/tool_catalog";

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Types ──
import { BaseRendererProps } from "../../../types/tool/renderer.types";

// ── Utils ──
import {
  buildTreeFromPaths,
} from "../../../utils/renderer.util";

// ── UI ──
import { getFolderIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──
import { TreeBlock } from "@/shared/components/ui/TreeBlock";
import ErrorBlock from "../../../blocks/error/ErrorBlock";
import { ToolCallItem } from "../../../components/chatbody/toolcallitem/ToolCallItem";
import { AnimatePresence, motion } from "motion/react";

// ─── Component ───────────────────────────────────────────────────────────────

export const ListFilesRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  isDisplayOnly = false,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(true);

  const { actionId, isError, errorMessage, nextUserMessage } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    allMessages,
  });
  const rawPath = action.params.folder_path || action.params.path || "";
  const displayName = rawPath ? rawPath.split("/").pop() || rawPath : ".";



  const output = toolOutputs?.[actionId]?.output;

  let codeContent = "";
  let rawTreeData: any = null;

  if (Array.isArray(output)) {
    rawTreeData = output;
    codeContent = JSON.stringify(output, null, 2);
  } else {
    codeContent = typeof output === "string" ? output : "";
  }

  const isCompleted = Boolean(
    !!isActionClicked ||
      isError ||
      (codeContent && codeContent.trim().length > 0) ||
      !!nextUserMessage,
  );

  let fileCount = 0;
  let folderCount = 0;
  let fileCountFromListFiles = 0;

  if (!isError) {
    if (rawTreeData && Array.isArray(rawTreeData)) {
      const countNodes = (nodes: any[]): { files: number; folders: number } => {
        let files = 0;
        let folders = 0;
        for (const node of nodes) {
          if (node.type === "file") {
            files++;
          } else if (node.type === "folder" || node.type === "directory") {
            folders++;
            if (node.children && Array.isArray(node.children)) {
              const childCounts = countNodes(node.children);
              files += childCounts.files;
              folders += childCounts.folders;
            }
          }
        }
        return { files, folders };
      };

      const counts = countNodes(rawTreeData);
      fileCountFromListFiles = counts.files;
      folderCount = counts.folders;
      fileCount = fileCountFromListFiles + folderCount;
    } else if (codeContent) {
      const lines = codeContent.split("\n").filter((line) => line.trim());

      lines.forEach((line) => {
        const trimmed = line.trim();
        if (trimmed.endsWith("/")) {
          folderCount++;
        } else if (trimmed && !trimmed.startsWith("//")) {
          fileCountFromListFiles++;
        }
      });
      fileCount = fileCountFromListFiles + folderCount;
    }
  }

  const depth = action.params.depth;
  const subParts: string[] = [];
  if (rawPath) subParts.push(rawPath);
  if (!isCompleted) {
    subParts.push("Pending approval");
  } else if (!isError && fileCount > 0) {
    if (depth !== undefined && depth !== null) subParts.push(`depth ${depth}`);
    subParts.push(`${folderCount} ${folderCount === 1 ? "folder" : "folders"}`);
    subParts.push(
      `${fileCountFromListFiles} ${fileCountFromListFiles === 1 ? "file" : "files"}`,
    );
  }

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
        toolType="list_files"
        fileIcon={getFolderIconPath(rawPath)}
        name={getToolLabel('list_files')}
        value={displayName}
        branch
        subText={subParts.join(" · ")}
        tone={tone}
        tooltip={rawPath}
        onClick={() => setIsCollapsed((v) => !v)}
        trailing={
          <span
            className={`codicon codicon-chevron-${isCollapsed ? "right" : "down"}`}
            style={{ fontSize: "10px", opacity: 0.5 }}
          />
        }
      >

      {isError && errorMessage && (
        <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
      )}

      {codeContent && !isError && (
        <AnimatePresence initial={false}>{!isCollapsed && (<motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: "hidden" }}>
        {(() => {
          const isEmpty = codeContent.includes(
            "is empty (no files or folders inside)",
          );

          if (isEmpty) {
            return (
              <div
                style={{
                  marginTop: "8px",
                  padding: "8px 12px",
                  backgroundColor:
                    "var(--vscode-editor-background, var(--vscode-textCodeBlock-background))",
                  border:
                    "1px solid var(--vscode-widget-border, rgba(255,255,255,0.08))",
                  borderRadius: "4px",
                  fontSize: "11px",
                  color: "var(--vscode-descriptionForeground)",
                  fontStyle: "italic",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span
                  className="codicon codicon-info"
                  style={{ fontSize: "12px" }}
                />
                <span>
                  The folder{" "}
                  <code
                    style={{
                      padding: "1px 4px",
                      backgroundColor: "var(--vscode-textCodeBlock-background)",
                      borderRadius: "2px",
                      fontFamily: "var(--vscode-editor-font-family, monospace)",
                    }}
                  >
                    {rawPath}
                  </code>{" "}
                  is empty (no files or folders inside).
                </span>
              </div>
            );
          }

          const openFile = (fullPath: string) =>
            extensionService.postMessage({
              command: "openFile",
              path: fullPath,
            });

          if (rawTreeData && Array.isArray(rawTreeData)) {
            return <TreeBlock files={rawTreeData} onFileClick={openFile} />;
          }

          const filePaths = codeContent
            .split("\n")
            .filter(Boolean)
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith("//"));

          return (
            <TreeBlock
              files={buildTreeFromPaths(filePaths)}
              onFileClick={openFile}
            />
          );
        })()}
        </motion.div>)}</AnimatePresence>
      )}
      </ToolCallItem>
    </div>
  );
};