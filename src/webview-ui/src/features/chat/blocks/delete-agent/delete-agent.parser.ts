/**
 * ------------------------------------------------------------------
 * Delete Agent Parser
 * ------------------------------------------------------------------
 * Parse params của tool delete_agent và kiểm tra agent_id bắt buộc.
 *
 * Main functions:
 * - parseDeleteAgent() : Trả về { agent_id } hoặc _validationError
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { pickParam, readJsonParams } from "../../utils/tool_parser.util";

// ─── Functions ──────────────────────────────────────────────────────────
export function parseDeleteAgent(raw: string): Record<string, any> {
  const agent_id = pickParam(raw, readJsonParams(raw, 'delete_agent'), "agent_id");
  if (!agent_id) return { _validationError: "Missing required field: agent_id" };
  return { agent_id };
}