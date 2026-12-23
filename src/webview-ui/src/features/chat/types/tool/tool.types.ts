/**
 * ------------------------------------------------------------------
 * Tool Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cơ bản cho tham số và block của các tool: file, lệnh
 * terminal.
 *
 * Main types:

 * - RunCommandParams    : Tham số tool run_command
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────

// ===== RUN COMMAND =====
export interface RunCommandParams {
  command: string;
  cwd?: string;
  folder_path?: string;
  folderPath?: string;
}

