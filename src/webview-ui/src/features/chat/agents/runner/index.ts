import { buildRoleMcpSections } from "../../prompts/shared/mcp";

import { FILE_TOOLS, TOOL_REGISTRY, toolList, type ToolName } from "../../prompts/shared/tool-names";
import { XML_CALL_EXAMPLES, XML_TOOL_DOCS, JSON_CALL_EXAMPLES, JSON_TOOL_DOCS, HONESTY_RULES } from "../../prompts/shared/tool-docs";
import { DEFAULT_TOOL_FORMAT, joinSections, type ToolFormat, type WorkflowAgentPromptConfig } from "../../prompts/shared/types";
import { renderToolDocs } from "../../tools/tool-docs";
import { buildRunnerIdentity } from "./prompt/identity";
import { buildRunnerWorkflow } from "./prompt/workflow";
import { buildRunnerConstraints } from "./prompt/constraints";

export const RUNNER_TOOLS: ToolName[] = [
  ...FILE_TOOLS.filter((tool) => tool !== TOOL_REGISTRY.readSkill.id),
  TOOL_REGISTRY.sendMessage.id,
];

const buildRunnerTools = (format: ToolFormat): string =>
  joinSections(
    format === "json" ? "# TOOLS (JSON FORMAT)" : "# TOOLS",
    format === "json" ? JSON_CALL_EXAMPLES : XML_CALL_EXAMPLES,
    format === "json" ? JSON_TOOL_DOCS : XML_TOOL_DOCS,
    renderToolDocs("runner", format, [TOOL_REGISTRY.sendMessage.id]),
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
