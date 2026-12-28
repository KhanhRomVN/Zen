/**
 * ------------------------------------------------------------------
 * Chat Exports
 * ------------------------------------------------------------------
 * Điểm export công khai của feature chat cho các module bên ngoài,
 * gồm kiểu tool, kiểu và hàm ghép system prompt, hook workspace và
 * component MarkdownBlock.
 *
 * Main exports:
 * - SystemPromptMode, PromptLengthMode, SystemInfo : Kiểu cấu hình prompt
 * - combinePromptsForMode() : Ghép các phần prompt theo mode
 * - useWorkspaceData()      : Hook lấy dữ liệu workspace
 * - MarkdownBlock           : Component render markdown
 * ------------------------------------------------------------------
 */

// ─── Exports ────────────────────────────────────────────────────────────
export type {
  SystemPromptMode,
  PromptLengthMode,
  SystemInfo,
} from "./agents/agent.registry";
export { combinePromptsForMode } from "./agents/agent.registry";

export { useWorkspaceData } from "./hooks/workspace/useWorkspaceData";
export { MarkdownBlock } from "./blocks/markdown/MarkdownBlock";
