/**
 * ------------------------------------------------------------------
 * Send Message Parser
 * ------------------------------------------------------------------
 * Parse params của tool send_message, hỗ trợ cả JSON và XML, và kiểm
 * tra agent_id, message bắt buộc.
 *
 * Main functions:
 * - parseSendMessage() : Trả về { agent_id, message, delay_seconds } hoặc _validationError
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { pickParam, readJsonParams } from "../shared/agent-tool-parser.util";
import { TOOL_IDS } from "../tool-ids";

// ─── Functions ──────────────────────────────────────────────────────────
export function parseSendMessage(raw: string): Record<string, any> {
  const json = readJsonParams(raw, TOOL_IDS.SEND_MESSAGE);
  const agent_id = pickParam(raw, json, "agent_id");
  const message =
    pickParam(raw, json, "message") ??
    (json
      ? undefined
      : raw.match(/<send_message[^>]*>([\s\S]*?)<\/send_message>/)?.[1]?.trim());

  if (!agent_id || !message) {
    return { _validationError: "Missing required fields: agent_id, message" };
  }
  const delay_seconds = Number(pickParam(raw, json, "delay_seconds") ?? json?.delay_seconds) || 0;
  return { agent_id, message, delay_seconds };
}