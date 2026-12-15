/**
 * Tag and Tool Type Definitions
 *
 * This file contains all type definitions related to tags, tools, and permissions.
 * Extracted from constants.ts for better separation of concerns.
 */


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
 * This type is computed from TAG_REGISTRY at runtime
 */
export type ToolType = import("@/features/chat/types/tag.types").ToolType;

/**
 * Type-safe UI tag type union (only ui tags)
 * This type is computed from TAG_REGISTRY at runtime
 */
export type UITagType = import("@/features/chat/types/tag.types").UITagType;

/**
 * Type-safe unified tag type union (all tags)
 * This type is computed from TAG_REGISTRY at runtime
 */
export type TagType = import("@/features/chat/types/tag.types").TagType;
