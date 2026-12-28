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
import type { TagType } from "../tool/tag.types";

export interface ContentBlockMap {
  tool: { type: "tool"; action: ToolAction; actionIndex?: number };
  error: {
    type: "error";
    content: string;
    errorCode?: string;
    toolName?: string;
    toolParams?: Record<string, any>;
  };
}

export type ContentBlock = ContentBlockMap[keyof ContentBlockMap];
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
