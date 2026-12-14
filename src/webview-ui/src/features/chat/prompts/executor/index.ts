import { buildRoleMcpSections } from "../shared/mcp";
import { EXECUTOR_TOOLS } from "./tools-list";
import { buildLoggingRules } from "../code/logging";
import { DEFAULT_TOOL_FORMAT } from "../shared/types";
import type { WorkflowAgentPromptConfig } from './types';
import { joinSections } from './types';
import { buildExecutorIdentity } from './identity';
import { buildExecutorWorkflow } from './workflow';
import { buildExecutorConstraints } from './constraints';
import { buildExecutorSystemContext } from './system-context';
import { EXECUTOR_TOOL_VALIDATION_XML, EXECUTOR_TOOL_VALIDATION_JSON } from './tool-validation';
import { EXECUTOR_TOOLS_REFERENCE_XML, EXECUTOR_TOOLS_REFERENCE_JSON } from './tools-reference';
import { buildExecutorSkillReference } from './skill-reference';

export { buildExecutorIdentity } from './identity';
export { buildExecutorWorkflow, RESULT_FORMAT } from './workflow';
export { buildExecutorConstraints } from './constraints';
export { buildExecutorSystemContext } from './system-context';
export type { SystemInfo } from './types';
export { EXECUTOR_TOOL_VALIDATION_XML, EXECUTOR_TOOL_VALIDATION_JSON } from './tool-validation';
export { EXECUTOR_TOOLS_REFERENCE_XML, EXECUTOR_TOOLS_REFERENCE_JSON } from './tools-reference';



export const buildExecutorPrompt = (config: WorkflowAgentPromptConfig): string => {
  const { language, systemInfo, toolFormat = DEFAULT_TOOL_FORMAT, mode = 'balanced' } = config;
  const isJson = toolFormat === 'json';

  const mcp = buildRoleMcpSections(config, EXECUTOR_TOOLS);
  return joinSections(
    mcp,
    mcp ? "" : (isJson ? EXECUTOR_TOOLS_REFERENCE_JSON : EXECUTOR_TOOLS_REFERENCE_XML),
    mcp ? "" : (isJson ? EXECUTOR_TOOL_VALIDATION_JSON : EXECUTOR_TOOL_VALIDATION_XML),
    buildExecutorSkillReference(toolFormat),
    buildExecutorIdentity(language, mode, toolFormat),
    buildExecutorWorkflow(mode),
    buildExecutorConstraints(mode, language, toolFormat),
    buildLoggingRules(toolFormat, mode),
    "Sub-agent override for LOGGING RULES: you never address the user. Where they say to ask the user, send TYPE: QUESTION, STATUS: BLOCKED to the orchestrator; where they say to ask the user to test, list it under OPEN ISSUES or NOTES.",
    buildExecutorSystemContext(systemInfo, mode),
  );
};
export { buildExecutorToolFormatReminder } from "./tool-format-reminder";
