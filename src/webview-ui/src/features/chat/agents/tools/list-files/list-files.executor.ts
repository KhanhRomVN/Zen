/**
 * ------------------------------------------------------------------
 * List Files Executor
 * ------------------------------------------------------------------
 * Thực thi tool list_files: gửi yêu cầu liệt kê thư mục tới extension,
 * lưu cây JSON cho UI và định dạng cây dạng text cho agent.
 *
 * Main features:
 * - execute() : Gửi listFiles, lưu toolOutputs và định dạng cây thư mục
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
import { requestAndAwait } from "../../../services/executor_request.service";

// ── Types ──
import {
  ExecutableToolAction,
  ExecutorContext,
  ExecutorOptions,
  ToolExecutor,
} from "../../../types/tool/executor.types";

// ─── Functions ──────────────────────────────────────────────────────────
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatLines(count: number): string {
  return `${count} ${count === 1 ? "line" : "lines"}`;
}

function countFilesRecursive(nodes: any[]): number {
  let count = 0;
  for (const node of nodes) {
    if (node.type === "file") {
      count += 1;
    } else if (node.children && node.children.length > 0) {
      count += countFilesRecursive(node.children);
    }
  }
  return count;
}

// ─── Class ──────────────────────────────────────────────────────────────
export class ListFilesExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { bypassIgnore = false } = options;
    const { setToolOutputs } = context;

    const folderPath = action.params.path || action.params.folder_path;
    const actionId = action.actionId;

    return requestAndAwait(context, {
      actionType: action.type,
      idPrefix: "list",
      timeoutHint: "Failed to list files.",
      buildMessage: (requestId) => ({
        command: "listFiles",
        path: folderPath,
        recursive: action.params.recursive,
        depth: action.params.depth,
        type: action.params.type,
        requestId,
        bypassIgnore,
      }),
      onMessage: (msg) => {
        if (msg.error) {
          return `[list_files for '${folderPath}'] Result: Error - ${msg.error}`;
        }
        const listResults = msg.files || msg.results;

        // Check if folder is empty
        if (
          !listResults ||
          (typeof listResults === "string" && listResults.trim() === "") ||
          (Array.isArray(listResults) && listResults.length === 0)
        ) {
          return `[list_files for '${folderPath}'] Result: The folder '${folderPath}' is empty (no files or folders inside).`;
        }

        // Store the raw JSON tree data in toolOutputs for TreeBlock to consume
        if (Array.isArray(listResults) && actionId) {
          setToolOutputs((prev) => ({
            ...prev,
            [actionId]: {
              // ToolOutput.output is typed string but TreeBlock reads this raw array; widen ToolOutput.output to fix properly.
              output: listResults as unknown as string,
              isError: false,
            },
          }));

          // Format as readable tree for agent (no emojis, no tree lines)
          const formatTree = (nodes: any[], indent: string = ""): string => {
            let result = "";
            nodes.forEach((node) => {
              // Node line (no tree characters, just indentation)
              if (node.type === "folder") {
                result += `${indent}${node.name}/`;
                if (node.children && node.children.length > 0) {
                  const total = countFilesRecursive(node.children);
                  result += ` (${total} ${total === 1 ? "file" : "files"} total)`;
                }
                result += "\n";
                if (node.children && node.children.length > 0) {
                  result += formatTree(node.children, indent + "  ");
                }
              } else {
                result += `${indent}${node.name}`;
                if (node.lines !== undefined) {
                  result += ` (${formatLines(node.lines)})`;
                } else if (node.size !== undefined) {
                  result += ` (${formatSize(node.size)})`;
                }
                result += "\n";
              }
            });
            return result;
          };

          const formattedOutput = formatTree(listResults);
          return `[list_files for '${folderPath}'] Result:\n${formattedOutput}`;
        } else {
          // Fallback
          const outputStr =
            typeof listResults === "string" ? listResults : String(listResults);
          return `[list_files for '${folderPath}'] Result:\n${outputStr}`;
        }
      },
      onTimeout: (error) =>
        `[list_files for '${folderPath}'] Result: Error - ${error}`,
    });
  }
}
