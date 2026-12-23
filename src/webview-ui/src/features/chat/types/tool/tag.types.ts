/**
 * ------------------------------------------------------------------
 * Tag Types
 * ------------------------------------------------------------------
 * Định nghĩa kiểu dữ liệu liên quan đến tag, tool và cấu hình MCP.
 * Được tách ra từ constants.ts để phân tách trách nhiệm rõ ràng hơn.
 *
 * Main types:
 * - TagCategory   : Phân loại tag (tool | ui)
 * - TagDefinition : Định nghĩa một tag trong registry
 * - ToolType      : Union các tool id

 * - TagType       : Union của toàn bộ tag
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolId } from '../../tools/tool-ids';

// ─── Types ──────────────────────────────────────────────────────────────

export interface TagDefinition {
  id: string;
  title?: string | null;


  timeout?: number;

  features?: {
    showFileStats?: boolean;
    validateFuzzyMatch?: boolean;
    isFileMutation?: boolean;
  };

  /** Có field này = tool được mở cho ChatGPT qua MCP gateway (executor cùng tên phải tồn tại). */
  mcp?: {
    title?: string;
    description: string;
    inputSchema: {
      type: "object";
      properties?: Record<string, unknown>;
      required?: string[];
    };
    annotations?: Record<string, unknown>;
  };
}

/**
 * Type-safe tool type union (only tools)
 * Derived from TOOL_IDS in tool-ids.ts
 */
export type ToolType = ToolId;

/**
 * Type-safe unified tag type union (all tags)
 */
export type TagType = ToolType;
