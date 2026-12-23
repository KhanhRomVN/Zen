/**
 * ------------------------------------------------------------------
 * Delete File Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool delete_file: thống kê thay đổi file và
 * tooltip khi hoàn tất.
 *
 * Main features:
 * - getFileChange()       : Đánh dấu file bị xóa
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Logic ──────────────────────────────────────────────────────────────
const deleteFileLogic: ToolLogic = {
  getFileChange: () => ({ additions: 0, deletions: 0, deleted: true }),
};

export default deleteFileLogic;