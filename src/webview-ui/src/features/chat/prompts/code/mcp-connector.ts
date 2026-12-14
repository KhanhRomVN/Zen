import { TOOL_REGISTRY } from "../shared/tool-names";
/** MCP connector section: URL tunnel do AIWeb2API cấp khi provider là ChatGPT MCP (tool được gọi qua connector, không qua text). */

export interface McpEndpointInfo {
  /** URL MCP public (qua Cloudflare Tunnel) mà ChatGPT dùng để gọi tool. */
  url: string;
  /** Tên connector đã đăng ký trong ChatGPT (nếu có). */
  connectorName?: string;
}

export const buildMcpConnectorSection = (info?: McpEndpointInfo, projectId?: string): string => {
  if (!info?.url && !projectId) return '';
  const name = info?.connectorName ?? 'Zen MCP';
  const where = info?.url ? ` at:\n${info.url}` : '.';
  const projectLine = projectId
    ? `\n- Current project_id: \`${projectId}\`. Pass it as the \`project_id\` parameter in BOTH list_tools and call_tool.`
    : '';

  return `# MCP CONNECTOR
Project tools are NOT exposed directly. The MCP connector "${name}"${where}
only exposes 2 meta-tools:
- \`list_tools\`: returns the real tools (name, description, inputSchema) of a project. You MUST call it before your first tool use in a conversation, and again whenever a tool is reported unknown.
- \`call_tool\`: executes a real tool. Params: \`project_id\`, \`name\` (tool name from list_tools), \`arguments\` (object matching that tool's inputSchema).${projectLine}
- Use only tools returned by list_tools, through call_tool. Do NOT print tool calls as text, JSON or XML in your reply.
- NEVER use your built-in container, shell, Python or code interpreter tools: they run in an isolated sandbox, not on the user's machine. Every command (including ${TOOL_REGISTRY.runCommand.id}) MUST go through call_tool.
- All paths are relative to the project root (CWD).
- Wait for each tool result before deciding the next step; results may be truncated — re-read with start_line/end_line when needed.
- If the connector is unavailable or a call fails, report the exact error to the user instead of guessing.
- Never include the connector URL in files, commits or logs.`;
};