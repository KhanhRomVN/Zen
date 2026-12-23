/**
 * ------------------------------------------------------------------
 * MCP Schema Helpers
 * ------------------------------------------------------------------
 * Helper dựng schema MCP cho các tool: mô tả tham số kiểu string và các
 * bộ annotation (read-only, mutating, destructive).
 *
 * Main functions:
 * - str()         : Tạo schema tham số kiểu string kèm mô tả
 * - readOnly      : Annotation cho tool chỉ đọc
 * - mutating      : Annotation cho tool có thay đổi dữ liệu
 * - destructive   : Annotation cho tool có thể phá huỷ dữ liệu
 * ------------------------------------------------------------------
 */

// ─── Functions ──────────────────────────────────────────────────────────
export const str = (description: string) => ({ type: 'string', description });

// ─── Constants ──────────────────────────────────────────────────────────
export const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
export const mutating = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
export const destructive = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };