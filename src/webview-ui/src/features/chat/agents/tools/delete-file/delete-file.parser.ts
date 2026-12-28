/**
 * ------------------------------------------------------------------
 * Delete File Parser
 * ------------------------------------------------------------------
 * Parse nội dung tag delete_file thành params của tool.
 *
 * Main functions:
 * - parseDeleteFile() : Trả về DeleteFileParams chứa file_path
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { extractParamValue } from "../../../utils/tool_parser.util";

// ─── Types ──────────────────────────────────────────────────────────────
export interface DeleteFileParams {
  file_path: string;
}

// ─── Functions ──────────────────────────────────────────────────────────
export const parseDeleteFile = (innerContent: string): DeleteFileParams => {
  // Parse according to tools-reference.ts schema: file_path only
  const filePath = extractParamValue(innerContent, "file_path");

  return {
    file_path: filePath || "",
  };
};
