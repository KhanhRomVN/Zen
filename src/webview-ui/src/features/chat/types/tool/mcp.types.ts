/**
 * ------------------------------------------------------------------
 * MCP Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu mô tả tool được mở qua MCP gateway.
 *
 * Main types:
 * - McpToolDefinition : Định nghĩa một MCP tool
 * ------------------------------------------------------------------
 */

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
