/**
 * ------------------------------------------------------------------
 * Delete File Executor
 * ------------------------------------------------------------------
 * Thực thi tool delete_file: gửi yêu cầu xóa file tới extension và trả
 * kết quả cho agent.
 *
 * Main features:
 * - execute() : Gửi deleteFile và chờ phản hồi hoặc timeout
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
export class DeleteFileExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
  
  ): Promise<string | null> {
    const filePath = action.params.file_path;

    const fail = (error: string) =>
      `[delete_file for '${filePath}'] Result: Error - ${error}`;

    return requestAndAwait(context, {
      actionType: action.type,
      idPrefix: "delete-file",
      timeoutHint: "Failed to delete file.",
      buildMessage: (requestId) => ({
        command: "deleteFile",
        file_path: filePath,
        requestId,
      }),
      onMessage: (msg) =>
        msg.error
          ? fail(msg.error)
          : `[delete_file for '${filePath}'] Result: File deleted successfully`,
      onTimeout: (error, requestId) => {
        console.warn(`[${action.type}] Timeout`, { requestId, filePath });
        return fail(error);
      },
    });
  }
}
