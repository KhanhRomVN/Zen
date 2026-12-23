/**
 * ------------------------------------------------------------------
 * Tool Utils
 * ------------------------------------------------------------------
 * Helper hiển thị cho tool action.
 *
 * Main functions:
 * - getFilename() : Tên hiển thị ngắn của action (tên file hoặc lệnh)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { TOOL_IDS } from "@/features/chat/tools/tool-ids";

// ── Types ──
import type { ToolAction } from "../../types/chat/response.types";

// ─── Functions ──────────────────────────────────────────────────────────
/**
 * Returns a short display name for an action — the filename for file tools,
 * or a truncated command string for run_command.
 */
export const getFilename = (action: ToolAction): string => {
  if (action.type === TOOL_IDS.RUN_COMMAND) {
    const cmd = action.params.command || action.params.text || "";
    return cmd.length > 50 ? cmd.substring(0, 50) + "..." : cmd;
  }
  const path =
    action.params.file_path ||
    action.params.folder_path ||
    action.params.path ||
    "";
  return path.split("/").pop() || path || "";
};
