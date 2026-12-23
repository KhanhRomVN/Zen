/**
 * ------------------------------------------------------------------
 * Receive Message Parser
 * ------------------------------------------------------------------
 * Parse params của tool receive_message (tin nhắn đến từ agent khác)
 * và kiểm tra from, body bắt buộc.
 *
 * Main functions:
 * - parseReceiveMessage() : Trả về { from, body } hoặc _validationError
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { pickParam, readJsonParams } from "../shared/agent-tool-parser.util";
import { TOOL_IDS } from "@/features/chat/tools/tool-ids";

// ─── Functions ──────────────────────────────────────────────────────────
export function parseReceiveMessage(raw: string): Record<string, any> {
  const json = readJsonParams(raw, TOOL_IDS.RECEIVE_MESSAGE);
  const from = pickParam(raw, json, "from");
  const body = pickParam(raw, json, "body");

  if (!from || !body) {
    return { _validationError: "Missing required fields: from, body" };
  }
  return { from, body };
}