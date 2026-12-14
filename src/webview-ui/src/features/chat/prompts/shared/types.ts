import type { SystemPromptMode } from "../code/config";
import { MODE_BEHAVIORS, MAX_READ_LINES_PER_TURN } from "../code/config";
import { DEFAULT_TOOL_FORMAT, type ToolFormat } from "../code/tool-format";
import type { McpEndpointInfo } from "../code/mcp-connector";

export { MODE_BEHAVIORS, MAX_READ_LINES_PER_TURN, DEFAULT_TOOL_FORMAT };
export type { SystemPromptMode, ToolFormat };
export type ModeBehaviorConfig = import("../code/config").ModeBehaviorConfig;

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
  promptLengthMode?: "short" | "medium" | "long" | "full" | "none";
}

export const joinSections = (...sections: (string | null | undefined)[]): string =>
  sections.filter((s): s is string => Boolean(s?.trim())).join("\n\n");

/** Host: build every sub-agent config from the orchestrator's so mode/format/MCP settings are inherited. */
export const inheritSubAgentConfig = (
  parent: WorkflowAgentPromptConfig,
): WorkflowAgentPromptConfig => ({ ...parent, promptLengthMode: "long" });
