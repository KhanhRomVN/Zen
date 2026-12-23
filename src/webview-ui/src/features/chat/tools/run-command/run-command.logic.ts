/**
 * ------------------------------------------------------------------
 * Run Command Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool run_command: mô tả action.
 *
 * Main features:
 * - formatAction() : Mô tả action kèm câu lệnh
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Logic ──────────────────────────────────────────────────────────────
const runCommandLogic: ToolLogic = {
  formatAction: ({ params }) => `Run: ${params.command || ""}`,
};

export default runCommandLogic;