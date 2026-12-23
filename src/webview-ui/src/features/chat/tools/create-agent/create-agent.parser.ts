/**
 * ------------------------------------------------------------------
 * Create Agent Parser
 * ------------------------------------------------------------------
 * Parse params của tool create_agent và kiểm tra agent_id, agent_type,
 * agent_name hợp lệ.
 *
 * Main functions:
 * - parseCreateAgent() : Trả về params của agent hoặc _validationError
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { pickParam, readJsonParams } from "../shared/agent-tool-parser.util";
import { TOOL_IDS } from "../tool-ids";

// ─── Constants ──────────────────────────────────────────────────────────
const VALID_AGENT_TYPES = ["planner", "executor", "reviewer", "runner"];
const VALID_AGENT_ID = /^[a-z][a-z0-9_]*$/;

// ─── Functions ──────────────────────────────────────────────────────────
export function parseCreateAgent(raw: string): Record<string, any> {
  const json = readJsonParams(raw, TOOL_IDS.CREATE_AGENT);
  const agent_id = pickParam(raw, json, "agent_id");
  const agent_type = pickParam(raw, json, "agent_type");
  const agent_name = pickParam(raw, json, "agent_name");

  if (!agent_id || !agent_type || !agent_name) {
    return {
      _validationError:
        "Missing required fields: agent_id, agent_type, agent_name",
    };
  }
  if (!VALID_AGENT_ID.test(agent_id)) {
    return {
      _validationError:
        "agent_id must be snake_case: lowercase letters, digits and underscores, starting with a letter",
    };
  }
  if (!VALID_AGENT_TYPES.includes(agent_type)) {
    return {
      _validationError: `agent_type must be one of: ${VALID_AGENT_TYPES.join(", ")}`,
    };
  }

  const params: Record<string, any> = { agent_id, agent_type, agent_name };
  for (const key of ["provider_id", "model_id", "account_id", "account_email"]) {
    const value = pickParam(raw, json, key);
    if (value) params[key] = value;
  }
  return params;
}