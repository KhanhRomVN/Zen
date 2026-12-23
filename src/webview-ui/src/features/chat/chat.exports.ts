/**
 * ------------------------------------------------------------------
 * Chat Exports
 * ------------------------------------------------------------------
 * Điểm export công khai của feature chat cho các module bên ngoài,
 * gồm kiểu tool, kiểu và hàm ghép system prompt, hook workspace và
 * component MarkdownBlock.
 *
 * Main exports:
 * - FileMutationToolName    : Kiểu tên tool thay đổi file
 * - SystemPromptMode, PromptLengthMode, SystemInfo : Kiểu cấu hình prompt
 * - combinePromptsForMode() : Ghép các phần prompt theo mode
 * - useWorkspaceData()      : Hook lấy dữ liệu workspace
 * - MarkdownBlock           : Component render markdown
 * ------------------------------------------------------------------
 */

// ─── Exports ────────────────────────────────────────────────────────────
export type { FileMutationToolName } from "./tools/tool-ids";
export type {
  SystemPromptMode,
  PromptLengthMode,
  SystemInfo,
} from "./agents/code";
export { combinePromptsForMode } from "./agents/code";

export { useWorkspaceData } from "./hooks/workspace/useWorkspaceData";
export { MarkdownBlock } from "./tools/markdown/MarkdownBlock";
