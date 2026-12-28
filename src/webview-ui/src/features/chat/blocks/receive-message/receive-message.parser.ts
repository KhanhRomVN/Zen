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
import { pickParam, readJsonParams } from "../../utils/tool_parser.util";

// ─── Functions ──────────────────────────────────────────────────────────
export function parseReceiveMessage(raw: string): Record<string, any> {
  const json = readJsonParams(raw, 'receive_message');
  const from = pickParam(raw, json, "from");
  const body = pickParam(raw, json, "body");

  if (!from || !body) {
    return { _validationError: "Missing required fields: from, body" };
  }
  return { from, body };
}