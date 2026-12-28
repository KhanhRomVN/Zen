import { buildMcpConnectorSection } from "./connector-section";
import { buildMcpToolList } from "../tools/doc-render.util";
import type { McpConfig } from "../../../types/agent/prompt.types";

/** MCP sections for one role, or null when the session does not use MCP. */
export const buildRoleMcpSections = (
  config: McpConfig,
  roleTools: readonly string[],
): string | null => {
  if (config.connectionType !== "mcp") return null;
  const names = config.mcpToolNames?.length
    ? roleTools.filter((tool) => config.mcpToolNames!.includes(tool))
    : [...roleTools];
  return [
    buildMcpConnectorSection(config.mcpEndpoint, config.projectId),
    buildMcpToolList(names.length ? names : roleTools),
    "In this MCP session, call these tools only through the connector. Every rule below about XML or JSON tool-call syntax does not apply.",
  ]
    .filter(Boolean)
    .join("\n\n");
};
