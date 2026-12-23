import type { SystemPromptMode } from "./mode-behaviors";
import { MODE_BEHAVIORS, MAX_READ_LINES_PER_TURN } from "./mode-behaviors";
import { DEFAULT_TOOL_FORMAT, type ToolFormat } from "./tool-format";
import type { McpEndpointInfo } from "./mcp-connector";

export { MODE_BEHAVIORS, MAX_READ_LINES_PER_TURN, DEFAULT_TOOL_FORMAT };
export type { SystemPromptMode, ToolFormat };
export type ModeBehaviorConfig = import("./mode-behaviors").ModeBehaviorConfig;

export interface SystemInfo {
  os: string;
  shell: string;
  homeDir: string;
  cwd: string;
  language: string;
  targetOS?: "auto" | "windows" | "linux";
}

export interface McpConfig {
  connectionType?: string;
  mcpEndpoint?: McpEndpointInfo;
  projectId?: string;
  mcpToolNames?: string[];
}

export interface WorkflowAgentPromptConfig extends McpConfig {
  toolFormat?: ToolFormat;
  language: string;
  systemInfo: SystemInfo;
  mode?: SystemPromptMode;
  promptLengthMode?: "short" | "medium" | "long" | "none";
}

export const joinSections = (...sections: (string | null | undefined)[]): string =>
  sections.filter((s): s is string => Boolean(s?.trim())).join("\n\n");
