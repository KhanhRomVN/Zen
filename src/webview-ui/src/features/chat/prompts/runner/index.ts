import { buildRoleMcpSections } from "../shared/mcp";
import { buildRoleFormatReminder } from "../shared/tool-format-reminder";
import { FILE_TOOLS, TOOL_REGISTRY, toolList, type ToolName } from "../shared/tool-names";
import { XML_CALL_EXAMPLES, XML_TOOL_DOCS, JSON_CALL_EXAMPLES, JSON_TOOL_DOCS, HONESTY_RULES } from "../shared/tool-docs";
import { DEFAULT_TOOL_FORMAT, joinSections, type ToolFormat, type WorkflowAgentPromptConfig } from "../shared/types";
import { renderToolDocs } from "../../tools/tool-docs";
import { buildExecutorSystemContext } from "../executor/system-context";
import { buildRunnerIdentity } from "./identity";
import { buildRunnerWorkflow } from "./workflow";
import { buildRunnerConstraints } from "./constraints";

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
  const { language, systemInfo, toolFormat = DEFAULT_TOOL_FORMAT, mode = "balanced" } = config;
  return joinSections(
    buildRoleMcpSections(config, RUNNER_TOOLS) ?? buildRunnerTools(toolFormat),
    buildRunnerIdentity(language),
    buildRunnerWorkflow(),
    buildRunnerConstraints(language, toolFormat),
    buildExecutorSystemContext(systemInfo, mode),
  );
};

export const buildRunnerToolFormatReminder = (toolFormat: ToolFormat): string =>
  buildRoleFormatReminder("runner", RUNNER_TOOLS, toolFormat);