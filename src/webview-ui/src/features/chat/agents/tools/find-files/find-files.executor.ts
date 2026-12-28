/**
 * ------------------------------------------------------------------
 * Find Files Executor
 * ------------------------------------------------------------------
 * Thực thi tool find_files: gửi yêu cầu tìm file tới extension và định
 * dạng danh sách kết quả kèm số lỗi/cảnh báo cho agent.
 *
 * Main features:
 * - execute() : Gửi findFiles, định dạng kết quả và xử lý timeout
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
import { requestAndAwait } from "../../../services/executor_request.service";

// ── Types ──
import {
  ExecutableToolAction,
  ExecutorContext,
  ToolExecutor,
} from "../../../types/tool/executor.types";

// ─── Class ──────────────────────────────────────────────────────────────
export class FindFilesExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
  ): Promise<string | null> {
    const fileName = action.params.file_name || "";
    const folderPath = action.params.folder_path;

    return requestAndAwait(context, {
      actionType: action.type,
      idPrefix: "find",
      timeoutHint: "Failed to find files.",
      buildMessage: (requestId) => ({
        command: "findFiles",
        fileName,
        folderPath,
        requestId,
      }),
      onMessage: (msg) => {
        if (msg.error) {
          return `[find_files] Result: Error - ${msg.error}`;
        }

        const matches = msg.matches || [];
        const totalMatches = msg.totalMatches || 0;
        const searchScope = msg.folderPath
          ? `in folder "${msg.folderPath}"`
          : "in entire workspace";

        let output = `[find_files] Searching for "${msg.fileName}" ${searchScope}\n`;
        output += `Found ${totalMatches} file(s)\n\n`;

        if (totalMatches === 0) {
          output += "No files found matching the search criteria.";
        } else {
          matches.forEach((match: any) => {
            const matchPath = typeof match === "string" ? match : match.path;
            let diagnosticInfo = "";

            if (
              typeof match === "object" &&
              (match.errorCount || match.warningCount)
            ) {
              const errorCount = match.errorCount || 0;
              const warningCount = match.warningCount || 0;

              if (errorCount > 0 || warningCount > 0) {
                const parts: string[] = [];
                if (errorCount > 0) {
                  parts.push(`${errorCount} error${errorCount > 1 ? "s" : ""}`);
                }
                if (warningCount > 0) {
                  parts.push(
                    `${warningCount} warning${warningCount > 1 ? "s" : ""}`,
                  );
                }
                diagnosticInfo = ` (${parts.join(", ")})`;
              }
            }

            output += `- ${matchPath}${diagnosticInfo}\n`;
          });
        }

        return output;
      },
      onTimeout: (error, requestId) => {
        console.warn(`[find_files] Timeout`, {
          requestId,
          fileName,
          folderPath,
        });
        return `[find_files] Result: Error - ${error}`;
      },
    });
  }
}
