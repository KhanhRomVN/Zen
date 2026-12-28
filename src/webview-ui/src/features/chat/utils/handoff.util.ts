/**
 * ------------------------------------------------------------------
 * Handoff Utils
 * ------------------------------------------------------------------
 * Helper cho việc sub-agent báo cáo lại orchestrator: kiểm tra có cần
 * nhắc handoff, dựng báo cáo lỗi và dựng tin nhắn nhắc.
 *
 * Main functions:
 * - needsHandoffReminder() : Kiểm tra sub-agent chưa báo cáo cho orchestrator
 * - buildErrorReport()     : Dựng báo cáo lỗi BLOCKED kèm thời gian retry
 * - buildHandoffReminder() : Dựng tin nhắn nhắc gửi send_message
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import { ORCHESTRATOR_META } from "../agents/agent-metas";
import type { ToolFormat } from "@/shared/types/tool-format";

// ─── Constants ──────────────────────────────────────────────────────────
const HANDOFF_OK = `[send_message to '${ORCHESTRATOR_META.id}'] Result: Message sent successfully`;
const TASK_MARKER = "<agent-message from=";
const REMINDER_MARKER = "[handoff_missing]";
const MAX_REMINDERS = 2;
const REPORT_TYPES = "RESULT, PLAN, REVIEW or QUESTION, matching your role";

interface HandoffMessage {
  role: string;
  content?: string;
}

export const needsHandoffReminder = (messages: HandoffMessage[]): boolean => {
  let taskIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (
      messages[i].role === "user" &&
      messages[i].content?.includes(TASK_MARKER)
    ) {
      taskIdx = i;
      break;
    }
  }
  if (taskIdx === -1) return false;

  let reminders = 0;
  for (const m of messages.slice(taskIdx + 1)) {
    const content = m.content ?? "";
    if (content.includes(HANDOFF_OK)) return false;
    if (content.includes(REMINDER_MARKER)) reminders++;
  }
  return reminders < MAX_REMINDERS;
};

const retryAfterSeconds = (error: string): number | null => {
  if (
    /\b(401|402|403)\b|unauthorized|forbidden|quota|insufficient/i.test(error)
  )
    return null;
  if (/\b429\b|rate.?limit|too many requests|RATE_EXCEEDED/i.test(error))
    return 60;
  return 15;
};

export const buildErrorReport = (error: string): string => {
  const seconds = retryAfterSeconds(error);
  return `TYPE: ERROR\nSTATUS: BLOCKED\nRETRY_AFTER_SECONDS: ${seconds ?? "NONE"}\nBODY:\n${error.slice(0, 500)}`;
};

export const buildHandoffReminder = (toolFormat: ToolFormat): string => {
  const call =
    toolFormat === "json"
      ? `{"tool":"send_message","params":{"agent_id":"${ORCHESTRATOR_META.id}","message":"TYPE: (${REPORT_TYPES})\\nSTATUS: OK or BLOCKED\\nBODY:\\n..."}}`
      : `<send_message><agent_id>${ORCHESTRATOR_META.id}</agent_id><message>TYPE: (${REPORT_TYPES})\nSTATUS: OK or BLOCKED\nBODY:\n...</message></send_message>`;
  return `${REMINDER_MARKER} Your last response did not report to the ${ORCHESTRATOR_META.id}, so the task is still open and nobody can see your work. Reply now with exactly one send_message to the ${ORCHESTRATOR_META.id} (your report, or a BLOCKED / QUESTION message) and nothing else:\n${call}`;
};
