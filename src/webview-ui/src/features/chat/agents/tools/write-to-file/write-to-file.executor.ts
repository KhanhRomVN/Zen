/**
 * ------------------------------------------------------------------
 * Write To File Executor
 * ------------------------------------------------------------------
 * Thực thi tool write_to_file: gửi yêu cầu ghi file tới extension và
 * lưu kết quả cho UI.
 *
 * Main features:
 * - execute() : Gửi writeFile, lưu toolOutputs và xử lý lỗi, timeout
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──


import { requestAndAwait } from "../../../services/executor_request.service";

// ── Types ──
import { ExecutableToolAction, ExecutorContext, ExecutorOptions, ToolExecutor } from '../../../types/tool/executor.types';

// ─── Class ──────────────────────────────────────────────────────────────
export class WriteToFileExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { bypassIgnore = false } = options;
    const { setToolOutputs, conversationIdRef } = context;
    const filePath = action.params.path || action.params.file_path;
    const actionId = action.actionId;
    // Dùng tên tool gốc trong result string (vd: "create_file" khi convert từ Claude)
    const toolName = action.params.original_tool_name || 'write_to_file';

    if (action.params.isError) {
      return `[${toolName} for '${filePath}'] Result: Error - ${action.params.errorMessage}`;
    }

    const fail = (error: string) => {
      console.error(`[write_to_file] Error response`, { filePath, error });
      setToolOutputs((prev) => ({
        ...prev,
        [actionId]: { output: `Error - ${error}`, isError: true },
      }));
      return `[${toolName} for '${filePath}'] Result: Error - ${error}`;
    };

    return requestAndAwait(context, {
      actionType: action.type,
      idPrefix: 'write',
      timeoutHint: 'The file write took too long to complete (possibly waiting for diagnostics).',
      buildMessage: (requestId) => ({
        command: 'writeFile',
        path: filePath,
        content: action.params.content,
        requestId,
        bypassIgnore,
        conversationId: conversationIdRef?.current,
        actionId,
      }),
      onMessage: (msg) => {
        if (msg.error) return fail(msg.error);
        setToolOutputs((prev) => ({
          ...prev,
          [actionId]: { output: action.params.content, isError: false },
        }));
        return `[${toolName} for '${filePath}'] Result: File written successfully`;
      },
      onTimeout: fail,
    });
  }
}
