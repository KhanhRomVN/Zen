/**
 * ------------------------------------------------------------------
 * Find Files Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool find_files: định dạng mô tả action.
 *
 * Main features:
 * - formatAction() : Mô tả action kèm số tên file cần tìm
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Logic ──────────────────────────────────────────────────────────────
const findFilesLogic: ToolLogic = {
  formatAction: ({ params }) => {
    const fileCount = params.file_names?.length || 0;
    return `${TOOL_IDS.FIND_FILES}: ${fileCount} file name${fileCount === 1 ? "" : "s"}`;
  },
};

export default findFilesLogic;