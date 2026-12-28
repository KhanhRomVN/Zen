/**
 * ------------------------------------------------------------------
 * Tag Types
 * ------------------------------------------------------------------
 * Định nghĩa kiểu dữ liệu liên quan đến tag và tool.
 * Được tách ra từ constants.ts để phân tách trách nhiệm rõ ràng hơn.
 *
 * Main types:
 * - TagCategory   : Phân loại tag (tool | ui)
 * - TagDefinition : Định nghĩa một tag trong registry
 * - ToolType      : Union các tool id
 * - TagType       : Union của toàn bộ tag
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface TagDefinition {
  id: string;
  title?: string | null;
  timeout?: number;
  features?: {
    showFileStats?: boolean;
    isFileMutation?: boolean;
  };
}

export type ToolType = string;
export type TagType = ToolType;
