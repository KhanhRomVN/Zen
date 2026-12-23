/**
 * ------------------------------------------------------------------
 * List Files Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool list_files: mô tả action.
 *
 * Main features:
 * - formatAction()        : Mô tả action kèm folder_path và type
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Logic ──────────────────────────────────────────────────────────────
const listFilesLogic: ToolLogic = {
  formatAction: ({ params }) => {
    const type = params.type ? ` [${params.type}]` : "";
    return `${TOOL_IDS.LIST_FILES}: ${params.folder_path || "unknown"}${type}`;
  },

};

export default listFilesLogic;