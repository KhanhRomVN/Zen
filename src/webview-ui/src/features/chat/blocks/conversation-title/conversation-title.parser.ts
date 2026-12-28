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
import { decodeHtmlEntities } from '../../utils/html_entities_decoder.util';

// ─── Types ──────────────────────────────────────────────────────────────
interface ConversationTitleParams {
  title: string;
}

// ─── Functions ──────────────────────────────────────────────────────────
export const parseConversationTitle = (
  innerContent: string,
): ConversationTitleParams => {
  return {
    title: decodeHtmlEntities(innerContent.trim()),
  };
};
export const extractConversationTitle = (parsed: any): string | undefined =>
  parsed?.contentBlocks?.find((b: any) => b.type === 'conversation_title')?.content;
