/**
 * ------------------------------------------------------------------
 * Chat Constants
 * ------------------------------------------------------------------
 * Các hằng số dùng chung cho feature chat: chiều cao khung stream,
 * loại hành động của tool, trạng thái thực thi và trạng thái terminal.
 * Đồng thời re-export các kiểu tag để tương thích ngược.
 *
 * Main constants:
 * - EXECUTION_STATUS    : Trạng thái thực thi (idle/running/error/done)

 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { TagDefinition, ToolType, TagType } from "../types/tool/tag.types";

// ─── Types ──────────────────────────────────────────────────────────────
// Re-export types for backward compatibility
export type { TagDefinition, ToolType, TagType };

// ── Execution Status ──
export const EXECUTION_STATUS = {
  IDLE: "idle",
  RUNNING: "running",
  ERROR: "error",
  DONE: "done",
} as const;
