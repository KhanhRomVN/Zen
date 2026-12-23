/**
 * ------------------------------------------------------------------
 * Replace In File Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool replace_in_file: thống kê thay đổi file,
 * mô tả action và tooltip.
 *
 * Main features:
 * - formatAction()        : Mô tả action kèm file_path
 * - getFileChange()       : Đếm số dòng thêm và xóa
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Functions ──────────────────────────────────────────────────────────
const countLines = (s: unknown): number =>
  typeof s === "string" && s.length > 0 ? s.split("\n").length : 0;


const replaceInFileLogic: ToolLogic = {
  formatAction: (action) =>
    `replace_in_file: ${action.params.file_path || "unknown"}`,

  getFileChange: (params) => ({
    additions: countLines(params.new_content),
    deletions: countLines(params.old_content),
    deleted: false,
  }),

};

export default replaceInFileLogic;