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
import { pickParam, readJsonParams } from "../shared/agent-tool-parser.util";
import { TOOL_IDS } from "../tool-ids";

// ─── Functions ──────────────────────────────────────────────────────────
export function parseDeleteAgent(raw: string): Record<string, any> {
  const agent_id = pickParam(raw, readJsonParams(raw, TOOL_IDS.DELETE_AGENT), "agent_id");
  if (!agent_id) return { _validationError: "Missing required field: agent_id" };
  return { agent_id };
}