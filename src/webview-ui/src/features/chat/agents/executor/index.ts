import { buildRoleMcpSections } from "../../prompts/shared/mcp";
import { EXECUTOR_TOOLS } from "./prompt/tools-list";
import { buildLoggingRules } from "../../prompts/shared/logging";
import { DEFAULT_TOOL_FORMAT } from "../../prompts/shared/types";
import type { WorkflowAgentPromptConfig } from "./types";
import { joinSections } from "./types";
import { buildExecutorIdentity } from "./prompt/identity";
import { buildExecutorWorkflow } from "./prompt/workflow";
import { buildExecutorConstraints } from "./prompt/constraints";
import { buildExecutorSystemContext } from "./prompt/system-context";
import {
  EXECUTOR_TOOL_VALIDATION_XML,
  EXECUTOR_TOOL_VALIDATION_JSON,
} from "./prompt/tool-validation";
import {
  EXECUTOR_TOOLS_REFERENCE_XML,
  EXECUTOR_TOOLS_REFERENCE_JSON,
} from "./prompt/tools-reference";
import { buildExecutorSkillReference } from "./prompt/skill-reference";

export { buildExecutorIdentity } from "./prompt/identity";
export { buildExecutorWorkflow } from "./prompt/workflow";
export { buildExecutorConstraints } from "./prompt/constraints";
export { buildExecutorSystemContext } from "./prompt/system-context";
export type { SystemInfo } from "./types";
export {
  EXECUTOR_TOOL_VALIDATION_XML,
  EXECUTOR_TOOL_VALIDATION_JSON,
} from "./prompt/tool-validation";
export {
  EXECUTOR_TOOLS_REFERENCE_XML,
  EXECUTOR_TOOLS_REFERENCE_JSON,
} from "./prompt/tools-reference";

export const buildExecutorPrompt = (
  config: WorkflowAgentPromptConfig,
): string => {
  const {
    language,
    systemInfo,
    toolFormat = DEFAULT_TOOL_FORMAT,
    mode = "balanced",
  } = config;
  const isJson = toolFormat === "json";

  const mcp = buildRoleMcpSections(config, EXECUTOR_TOOLS);
  return joinSections(
    mcp,
    mcp
      ? ""
      : isJson
        ? EXECUTOR_TOOLS_REFERENCE_JSON
        : EXECUTOR_TOOLS_REFERENCE_XML,
    mcp
      ? ""
      : isJson
        ? EXECUTOR_TOOL_VALIDATION_JSON
        : EXECUTOR_TOOL_VALIDATION_XML,
    buildExecutorSkillReference(toolFormat),
    buildExecutorIdentity(language, mode, toolFormat),
    buildExecutorWorkflow(mode),
    buildExecutorConstraints(mode, language, toolFormat),
    buildLoggingRules(toolFormat, mode),
    "Sub-agent override for LOGGING RULES: you never address the user. Where they say to ask the user, send TYPE: QUESTION, STATUS: BLOCKED to the orchestrator; where they say to ask the user to test, list it under OPEN ISSUES or NOTES.",
    buildExecutorSystemContext(systemInfo, mode),
  );
};
