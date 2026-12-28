/**
 * ------------------------------------------------------------------
 * Read File Executor
 * ------------------------------------------------------------------
 * Thực thi tool read_file: gửi yêu cầu đọc file tới extension, hỏi
 * người dùng khi file nhạy cảm và lưu kết quả cho UI.
 *
 * Main features:
 * - execute() : Gửi readFile, xử lý file nhạy cảm, lỗi và timeout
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

// ─── Class ──────────────────────────────────────────────────────────────
export class ReadFileExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { bypassIgnore = false } = options;
    const { setToolOutputs } = context;
    const filePath = action.params.path || action.params.file_path;
    const actionId = action.actionId;

    const fail = (error: string) => {
      setToolOutputs((prev) => ({
        ...prev,
        [actionId]: { output: `Error - ${error}`, isError: true },
      }));
      return `[read_file for '${filePath}'] Result: Error - ${error}`;
    };

    return requestAndAwait(context, {
      actionType: action.type,
      idPrefix: "read",
      timeoutHint: "The file operation took too long to complete.",
      buildMessage: (requestId) => ({
        command: "readFile",
        path: filePath,
        start_line: action.params.start_line,
        end_line: action.params.end_line,
        requestId,
        bypassIgnore,
      }),
      onMessage: (msg) => {
        if (msg.error) return fail(msg.error);
        const content = msg.content || "";
        setToolOutputs((prev) => ({
          ...prev,
          [actionId]: { output: content, isError: false },
        }));
        return `[read_file for '${filePath}'] Result:\n\`\`\`\n${content}\n\`\`\``;
      },
      onTimeout: (error, requestId) => {
        console.warn(`[${action.type}] Timeout`, { requestId, filePath });
        return fail(error);
      },
    });
  }
}