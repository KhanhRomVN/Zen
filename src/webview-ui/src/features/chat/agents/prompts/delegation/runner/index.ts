import { RUNNER_META } from "./meta";
import { buildRoleMcpSections } from "../../../shared/mcp/role-sections";

import { TOOL_REGISTRY, toolList, type ToolName } from "../../../shared/tools/tool-names";
import { XML_CALL_EXAMPLES, XML_TOOL_DOCS, JSON_CALL_EXAMPLES, JSON_TOOL_DOCS, HONESTY_RULES } from "../../../shared/tools/tool-docs";
import { DEFAULT_TOOL_FORMAT, type ToolFormat } from "../../../shared/tools/tool-format";
import { joinSections } from "../../../shared/sections/join-sections";
import { type WorkflowAgentPromptConfig } from "../../../../types/agent/prompt.types";
import { renderToolDocs } from "../../../shared/tools/doc-render.util";
import { ROLE_TOOLS } from "../../../shared/tools/role-tools";
import { buildRunnerIdentity } from "./prompt/identity";
import { buildRunnerWorkflow } from "./prompt/workflow";
import { buildRunnerConstraints } from "./prompt/constraints";

export const RUNNER_TOOLS: ToolName[] = ROLE_TOOLS[RUNNER_META.id];

const buildRunnerTools = (format: ToolFormat): string =>
  joinSections(
    format === "json" ? "# TOOLS (JSON FORMAT)" : "# TOOLS",
    format === "json" ? JSON_CALL_EXAMPLES : XML_CALL_EXAMPLES,
    format === "json" ? JSON_TOOL_DOCS : XML_TOOL_DOCS,
    renderToolDocs(RUNNER_META.id, format, [TOOL_REGISTRY.sendMessage.id]),
    `Valid tools (no others exist): ${toolList(RUNNER_TOOLS)}.`,
    HONESTY_RULES,
  );

export const buildRunnerPrompt = (config: WorkflowAgentPromptConfig): string => {
  const { language, systemInfo, toolFormat = DEFAULT_TOOL_FORMAT } = config;
  return joinSections(
    buildRoleMcpSections(config, RUNNER_TOOLS) ?? buildRunnerTools(toolFormat),
    buildRunnerIdentity(language),
    buildRunnerWorkflow(),
    buildRunnerConstraints(language, toolFormat),
    `# SYSTEM ENVIRONMENT\nOS: ${systemInfo.os}, Shell: ${systemInfo.shell}, Home: ${systemInfo.homeDir}, CWD: ${systemInfo.cwd}, Language: ${systemInfo.language}\nAll paths are relative to CWD. Do not use a bare cd.`,
  );
};
