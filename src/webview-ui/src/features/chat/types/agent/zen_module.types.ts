import type { ToolFormat } from '@/shared/types/tool-format';
/**
 * ------------------------------------------------------------------
 * Zen Module Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu mô tả khả năng của module Zen và cấu hình MCP.
 *
 * Main types:
 * - SelectableCapability : Khả năng có danh sách lựa chọn và mặc định
 * - ZenModuleCapabilities: Tập khả năng của một module
 * - McpToolDefinition    : Định nghĩa một MCP tool
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface SelectableCapability {
  options: readonly string[];
  default: string;
}

export interface ZenModuleCapabilities {
  promptLength?: boolean | SelectableCapability;
  styleCode?: boolean | SelectableCapability;
  skill?: boolean;
  toolFormats?: Array<ToolFormat>;
  multiAgent?: boolean;
}

export interface McpToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: {
    type: "object";
    properties?: Record<string, unknown>;
    required?: string[];
  };
  annotations?: Record<string, unknown>;
}
