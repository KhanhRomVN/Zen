/**
 * Tag and Tool Type Definitions
 *
 * This file contains all type definitions related to tags, tools, and permissions.
 * Extracted from constants.ts for better separation of concerns.
 */

import type { ToolId, UiTagId } from '../tools/tool-ids';

// ============= TAG TYPES =============

export type TagCategory = "tool" | "ui";

export interface TagDefinition {
  id: string;
  title?: string | null;
  category: TagCategory;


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
 * Type-safe UI tag type union (only ui tags)
 * Derived from UI_TAG_IDS in tool-ids.ts
 */
export type UITagType = UiTagId;

/**
 * Type-safe unified tag type union (all tags)
 */
export type TagType = ToolType | UITagType;
