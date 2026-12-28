/**
 * ------------------------------------------------------------------
 * Find Files Renderer
 * ------------------------------------------------------------------
 * Render tool find_files: hiển thị kết quả tìm file dạng cây.
 *
 * Main features:
 * - FindFilesRenderer : Render tool find_files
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
import { getFileIconPath } from "@/shared/files/file_icon_mapper.util";

// ── Components ──
import { TreeBlock } from "@/shared/components/ui/TreeBlock";
import ErrorBlock from "../../../blocks/error/ErrorBlock";
import { ToolCallItem } from "../../../components/chatbody/toolcallitem/ToolCallItem";
import { AnimatePresence, motion } from "motion/react";

// ─── Component ───────────────────────────────────────────────────────────────

export const FindFilesRenderer: React.FC<BaseRendererProps> = ({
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

  const { actionId, isError, errorMessage, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    allMessages,
  });


  const output = toolOutputs?.[actionId]?.output;
  const codeContent = typeof output === "string" ? output : "";


  let fileCount = 0;
  if (codeContent && !isError) {
    const match = codeContent.match(/Found (\d+) file\(s\)/);
    if (match) {
      fileCount = parseInt(match[1], 10);
    }
  }

  const fileName = action.params.file_name || "";
  const folderPath = action.params.folder_path || ".";

  const tone = isError
    ? "error"
    : isDisplayOnly || isCompleted
      ? "success"
      : "pending";

  const subText = isCompleted
    ? `${fileCount} ${fileCount === 1 ? "file" : "files"} · ${folderPath}`
    : `Pending approval · ${folderPath}`;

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
        toolType="find_files"
        fileIcon={getFileIconPath(fileName)}
        name={getToolLabel('find_files')}
        value={fileName}
        branch
        subText={subText}
        tone={tone}
        tooltip={folderPath}
        onClick={isCompleted ? () => setIsCollapsed((v) => !v) : undefined}
        trailing={
          isCompleted ? (
            <span
              className={`codicon codicon-chevron-${isCollapsed ? "right" : "down"}`}
              style={{ fontSize: "10px", opacity: 0.5 }}
            />
          ) : undefined
        }
      >

      {isError && errorMessage && (
        <ErrorBlock content={errorMessage} compact={true} maxHeight="300px" />
      )}

      {codeContent && !isError && (
        <AnimatePresence initial={false}>{!isCollapsed && (<motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: "hidden" }}>
        <div style={{ marginTop: "8px" }}>
          {(() => {
            const filePaths: string[] = [];

            for (const line of codeContent.split("\n")) {
              if (line.startsWith("- ")) {
                const filePath = line
                  .substring(2)
                  .trim()
                  .replace(/ \((?:\d+ (?:error|warning)s?(?:, )?)+\)$/, "");
                if (filePath) {
                  filePaths.push(filePath);
                }
              }
            }

            if (filePaths.length === 0) {
              return (
                <div
                  style={{
                    padding: "10px 12px",
                    backgroundColor:
                      "var(--vscode-editor-background, var(--vscode-textCodeBlock-background))",
                    border:
                      "1px solid var(--vscode-widget-border, rgba(255,255,255,0.08))",
                    borderRadius: "4px",
                    color: "var(--vscode-descriptionForeground)",
                    opacity: 0.7,
                    fontStyle: "italic",
                    fontSize: "11px",
                  }}
                >
                  No files found matching the search criteria.
                </div>
              );
            }

            return (
              <div
                style={{
                  padding: "10px 12px",
                  backgroundColor:
                    "var(--vscode-editor-background, var(--vscode-textCodeBlock-background))",
                  border:
                    "1px solid var(--vscode-widget-border, rgba(255,255,255,0.08))",
                  borderRadius: "4px",
                  maxHeight: "400px",
                  overflowY: "auto",
                }}
              >
                <TreeBlock
                  files={buildTreeFromPaths(filePaths)}
                  onFileClick={(path) => {
                    extensionService.postMessage({
                      command: "openFile",
                      path,
                    });
                  }}
                />
              </div>
            );
          })()}
        </div>
        </motion.div>)}</AnimatePresence>
      )}
      </ToolCallItem>
    </div>
  );
};