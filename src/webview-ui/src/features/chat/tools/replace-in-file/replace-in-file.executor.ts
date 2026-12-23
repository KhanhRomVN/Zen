/**
 * ------------------------------------------------------------------
 * Replace In File Executor
 * ------------------------------------------------------------------
 * Thực thi tool replace_in_file: gửi yêu cầu thay nội dung file tới
 * extension và lưu kết quả, phiên bản cho UI.
 *
 * Main features:
 * - execute() : Kiểm tra lỗi từ parser, gửi replaceInFile, xử lý lỗi và timeout
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { TOOL_IDS } from "@/features/chat/tools/tool-ids";
import { runFileRequest } from "../shared/run-file-request";

// ── Types ──
import { ExecutableToolAction, ExecutorContext, ExecutorOptions, ToolExecutor } from '../../types/tool/executor.types';

// ─── Class ──────────────────────────────────────────────────────────────
export class ReplaceInFileExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { bypassIgnore = false } = options;
    const { setToolOutputs, conversationIdRef } = context;
    const filePath = action.params.path || action.params.file_path;
    const actionId = action.actionId;
    // Nếu tool được convert từ claude (vd: str_replace → replace_in_file),
    // dùng tên tool gốc và sandbox path để build result string trả về cho claude.
    const resultToolName = action.params.original_tool_name || TOOL_IDS.REPLACE_IN_FILE;
    const resultPath = action.params.original_path || filePath;

    // Check for validation error from parser
    if (action.params._validationError) {
      const errMsg = action.params._validationError;
      console.warn(
        `[Zen][replace_in_file] Validation error | file="${filePath}" | error="${errMsg}"`,
      );
      return `[${resultToolName} for '${resultPath}'] Result: Error - ${errMsg}`;
    }

    const messageTimestamp = Date.now(); // Current timestamp for this tool execution
    const responseNumber = action.responseNumber; // Response number from the triggering message

    return runFileRequest({
      action,
      context,
      requestPrefix: 'replace',
      filePath,
      timeoutDetail:
        'The file replacement took too long to complete (possibly waiting for diagnostics).',
      buildMessage: (requestId, allowSensitive) => ({
        command: 'replaceInFile',
        path: filePath,
        old_str: action.params.old_content,
        new_str: action.params.new_content,
        requestId,
        bypassIgnore,
        allowSensitive,
        conversationId: conversationIdRef?.current,
        actionId,
        messageId: actionId, // Use actionId as messageId for tracking
        messageTimestamp, // Timestamp for revert tracking
        responseNumber, // Response number for precise revert tracking
      }),
      onSuccess: (msg) => {
        const versionInfo = msg.version ? ` (version #${msg.version})` : '';
        setToolOutputs((prev) => ({
          ...prev,
          [actionId]: {
            output: msg.content || action.params.new_content || '',
            isError: false,
            version: msg.version || undefined,
          },
        }));
        return `[${resultToolName} for '${resultPath}'] Result: File updated successfully${versionInfo}`;
      },
      fail: (error) => {
        console.error(`[replace_in_file] Error response`, { filePath, error });
        setToolOutputs((prev) => ({
          ...prev,
          [actionId]: { output: `Error - ${error}`, isError: true },
        }));
        return `[${resultToolName} for '${resultPath}'] Result: Error - ${error}`;
      },
    });
  }
}
