
import type {
  TagCategory,
  TagDefinition,
  ToolType,
  UITagType,
  TagType,
} from "../types/tag.types";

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
