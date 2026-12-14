
import type {
  TagCategory,
  TagDefinition,
  ToolType,
  UITagType,
  TagType,
} from "../types/tag.types";
import { TOOL_DEFS, type ToolName } from "../tools/tool.registry";

// Re-export types for backward compatibility
export type {
  TagCategory,
  TagDefinition,
  ToolType,
  UITagType,
  TagType,
};

export const STREAM_BOX_HEIGHT = 154;


// ===== TOOL ACTION TYPES =====
export const TOOL_ACTION_TYPES = {
  ACCEPT: "accept",
  REJECT: "reject",
} as const;

// ===== EXECUTION STATUS =====
export const EXECUTION_STATUS = {
  IDLE: "idle",
  RUNNING: "running",
  ERROR: "error",
  DONE: "done",
} as const;

// ===== TERMINAL STATUS =====
export const TERMINAL_STATUS = {
  BUSY: "busy",
  FREE: "free",
} as const;

export type TerminalStatus =
  (typeof TERMINAL_STATUS)[keyof typeof TERMINAL_STATUS];


// ============= UNIFIED TAG REGISTRY =============
const UI_TAG_REGISTRY: Record<string, TagDefinition> = {
  markdown: {
    id: "markdown",
    title: null,
    category: "ui",
  },
  thinking: {
    id: "thinking",
    title: null,
    category: "ui",
  },
  question: {
    id: "question",
    title: "QUESTION",
    category: "ui",
  },
};

export const TAG_REGISTRY: Record<string, TagDefinition> = {
  ...Object.fromEntries(
    TOOL_DEFS.map((def) => [
      def.id,
      {
        id: def.id,
        title: def.title,
        category: def.category ?? "tool",
        timeout: def.timeout,
        features: def.features,
      } as TagDefinition,
    ]),
  ),
  ...UI_TAG_REGISTRY,
};

// ============= HELPER FUNCTIONS =============

/**
 * Lấy tag definition (bao gồm cả tool và ui tag)
 */
export const getTagDef = (type: string): TagDefinition | undefined => {
  return TAG_REGISTRY[type];
};

/**
 * Lấy tất cả tool types (chỉ tools)
 */
export const getAllToolTypes = (): string[] => {
  return Object.entries(TAG_REGISTRY)
    .filter(([_, def]) => def.category === "tool")
    .map(([key]) => key);
};


// ============= HELPER FUNCTIONS FOR FILE STATS =============

export const shouldShowFileStats = (toolType: string): boolean => {
  const tag = getTagDef(toolType);
  return tag?.category === "tool"
    ? (tag.features?.showFileStats ?? false)
    : false;
};

/**
 * Check if a tool should validate fuzzy match before execution
 */
export const shouldValidateFuzzyMatch = (toolType: string): boolean => {
  const tag = getTagDef(toolType);
  return tag?.category === "tool"
    ? (tag.features?.validateFuzzyMatch ?? false)
    : false;
};

export type FileMutationTool = ToolName;

/**
 * Get timeout (ms) for a tool. Default: 60000ms (60s)
 */
export const getToolTimeout = (toolType: string): number => {
  const tag = getTagDef(toolType);
  return tag?.category === "tool" ? (tag.timeout ?? 60000) : 60000;
};

/**
 * Check if a tool type is clickable (i.e., it's a tool, not a UI tag)
 * UI tags are not clickable because they're just display content
 */
export const isToolClickable = (type: string): boolean => {
  const tag = getTagDef(type);
  return tag?.category === "tool";
};

/**
 * Get the display label for a tool type from TAG_REGISTRY
 * Returns the title field, or a formatted version of the tool type if not found
 */
export const getToolLabel = (toolType: string): string => {
  return (
    TAG_REGISTRY[toolType]?.title ?? toolType.toUpperCase().replace(/_/g, " ")
  );
};
