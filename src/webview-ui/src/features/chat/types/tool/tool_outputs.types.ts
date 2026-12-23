/**
 * ------------------------------------------------------------------
 * Tool Output Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cho kết quả trả về sau khi thực thi tool.
 *
 * Main types:
 * - ToolOutput  : Kết quả của một lần thực thi tool
 * - ToolOutputs : Map toolId -> ToolOutput
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface ToolOutput {
  output: string;
  isError: boolean;
  terminalId?: string;
  originalError?: string; // Preserve original error message from validation
  version?: number;
  oldContent?: string; // For revert_file: content before revert (used for diff view)
  newContent?: string; // For revert_file: content after revert (used for diff view)
}

export type ToolOutputs = Record<string, ToolOutput>;
