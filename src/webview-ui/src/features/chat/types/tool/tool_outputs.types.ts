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
  originalError?: string;
  version?: number;
  oldContent?: string;
  newContent?: string;
}

export type ToolOutputs = Record<string, ToolOutput>;
