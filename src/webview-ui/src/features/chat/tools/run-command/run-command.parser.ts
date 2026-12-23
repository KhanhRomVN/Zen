/**
 * ------------------------------------------------------------------
 * Run Command Parser
 * ------------------------------------------------------------------
 * Parse nội dung tag run_command thành params của tool, chấp nhận các
 * tên khác của thư mục làm việc (folder_path, folderPath, cwd).
 *
 * Main functions:
 * - parseRunCommand() : Trả về RunCommandParams
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { extractParamValue } from "../../utils/tool_parser.util";

// ── Types ──
import type { RunCommandParams } from "../../types/tool/tool.types";

// ─── Functions ──────────────────────────────────────────────────────────
export const parseRunCommand = (innerContent: string): RunCommandParams => {
  const folderPath =
    extractParamValue(innerContent, "folder_path") ||
    extractParamValue(innerContent, "folderPath") ||
    extractParamValue(innerContent, "cwd") ||
    undefined;

  
  return {
    command: extractParamValue(innerContent, "command") || "",

    cwd: folderPath,
    folder_path: folderPath,
    folderPath: folderPath,
  };
};
