/**
 * ------------------------------------------------------------------
 * Read Skill Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool read_skill: mô tả action.
 *
 * Main features:
 * - formatAction() : Mô tả action kèm skill_id
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Logic ──────────────────────────────────────────────────────────────
const readSkillLogic: ToolLogic = {
  formatAction: ({ params }) => `${TOOL_IDS.READ_SKILL}: ${params.skill_id || ""}`,
};

export default readSkillLogic;