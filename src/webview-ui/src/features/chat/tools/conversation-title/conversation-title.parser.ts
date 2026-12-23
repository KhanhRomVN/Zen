/**
 * ------------------------------------------------------------------
 * Conversation Title Parser
 * ------------------------------------------------------------------
 * Parse nội dung bên trong tag conversation_title thành params của tool.
 *
 * Main functions:
 * - parseConversationTitle()   : Trả về title đã trim từ nội dung tag
 * - extractConversationTitle() : Lấy title từ response đã parse, nếu có
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
import { TOOL_IDS } from '../tool-ids';

// ─── Types ──────────────────────────────────────────────────────────────
export interface ConversationTitleParams {
  title: string;
}

// ─── Functions ──────────────────────────────────────────────────────────
export const parseConversationTitle = (
  innerContent: string,
): ConversationTitleParams => {
  return {
    title: innerContent.trim(),
  };
};
export const extractConversationTitle = (parsed: any): string | undefined =>
  parsed?.contentBlocks?.find((b: any) => b.type === TOOL_IDS.CONVERSATION_TITLE)?.content;
