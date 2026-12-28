import { ORCHESTRATOR_META } from "../../../agent-metas";
import { buildRoleMcpSections } from "../../../shared/mcp/role-sections";
import { EXECUTOR_TOOLS } from "./prompt/tools-list";
import { buildLoggingRules } from "../../../shared/rules/logging";
import { DEFAULT_TOOL_FORMAT } from "../../../shared/tools/tool-format";
import type { WorkflowAgentPromptConfig } from "../../../../types/agent/prompt.types";
import { joinSections } from "../../../shared/sections/join-sections";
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
    `Sub-agent override for LOGGING RULES: you never address the user. Where they say to ask the user, send TYPE: QUESTION, STATUS: BLOCKED to the ${ORCHESTRATOR_META.id}; where they say to ask the user to test, list it under OPEN ISSUES or NOTES.`,
    buildExecutorSystemContext(systemInfo, mode),
  );
};
