/**
 * ------------------------------------------------------------------
 * Read File Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool read_file: mô tả action.
 *
 * Main features:
 * - formatAction()        : Mô tả action kèm file_path và khoảng dòng
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Logic ──────────────────────────────────────────────────────────────
const readFileLogic: ToolLogic = {
  formatAction: ({ params }) => {
    const range =
      params.start_line && params.end_line ? ` (${params.start_line}-${params.end_line})` : "";
    return `${TOOL_IDS.READ_FILE}: ${params.file_path || "unknown"}${range}`;
  },

};

export default readFileLogic;