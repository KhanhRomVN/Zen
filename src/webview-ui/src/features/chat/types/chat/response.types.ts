/**
 * ContentBlock for parser - same as GroupType but without 'key' field
 * Used by ResponseParser to build content blocks before key assignment
 */
export type ContentBlock =
  | { type: "markdown"; content: string }
  | { type: "code"; content: string; language: string }
  | {
      type: "question";
      options: string[];
      title?: string;
      optional?: boolean;
      questions?: Question[];
      selectedOption?: string;
      questionAnswers?: Record<string, any>;
    }
  | { type: "tool"; action: ToolAction; actionIndex?: number }
  | { type: "thinking"; content: string }
  | { type: "conversation_title"; content: string }
  | {
      type: "error";
      content: string;
      errorCode?: string;
      toolName?: string;
      toolParams?: Record<string, any>;
    };

/**
 * ------------------------------------------------------------------
 * Response Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cho response của LLM sau khi được parse thành nội dung
 * hiển thị và danh sách hành động tool.
 *
 * Main types:
 * - ParsedResponse : Kết quả parse một response của LLM
 * - ToolAction     : Một hành động tool được trích xuất từ response
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { Question } from '../tool/question.types';
import type { TagType } from '../tool/tag.types';

// ─── Types ──────────────────────────────────────────────────────────────
export interface ParsedResponse {
  followupQuestion: string | null;
  followupOptions: string[] | null;
  taskName: string | null;
  actions: ToolAction[];
  contentBlocks: ContentBlock[];
  displayText: string;
  question: ContentBlock | null;
  onlyThinkingDetected?: boolean;
}

export interface ToolAction {
  type: TagType;
  params: Record<string, any>;
  rawXml: string;
  isError?: boolean;
  errorMessage?: string;
  errorCode?: string;
}