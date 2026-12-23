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
// ── Utils ──
import { runFileRequest } from "../shared/run-file-request";

// ── Types ──
import {
  ExecutableToolAction,
  ExecutorContext,
  ExecutorOptions,
  ToolExecutor,
} from "../../types/tool/executor.types";

// ─── Class ──────────────────────────────────────────────────────────────
export class DeleteFileExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    options: ExecutorOptions = {},
  ): Promise<string | null> {
    const filePath = action.params.file_path;

    return runFileRequest({
      action,
      context,
      requestPrefix: "delete-file",
      filePath,
      timeoutDetail: "Failed to delete file.",
      buildMessage: (requestId, allowSensitive) => ({
        command: "deleteFile",
        file_path: filePath,
        requestId,
        allowSensitive,
      }),
      onSuccess: () =>
        `[delete_file for '${filePath}'] Result: File deleted successfully`,
      fail: (error) =>
        `[delete_file for '${filePath}'] Result: Error - ${error}`,
    });
  }
}
