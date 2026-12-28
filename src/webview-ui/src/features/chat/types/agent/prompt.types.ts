import type { ToolFormat } from '@/shared/types/tool-format';

export type SystemPromptMode = 'fast' | 'balanced' | 'thorough' | 'short' | 'none';

export interface McpEndpointInfo {
  /** URL MCP public (qua Cloudflare Tunnel) mà ChatGPT dùng để gọi tool. */
  url: string;
  /** Tên connector đã đăng ký trong ChatGPT (nếu có). */
  connectorName?: string;
}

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
