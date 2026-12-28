import { ORCHESTRATOR_META } from "../../../agent-metas";
import { buildRoleMcpSections } from "../../../shared/mcp/role-sections";
import { REVIEWER_TOOLS } from "./prompt/tools-reference";
import { buildLoggingRules } from "../../../shared/rules/logging";
import { DEFAULT_TOOL_FORMAT } from "../../../shared/tools/tool-format";
import type { WorkflowAgentPromptConfig } from "../../../../types/agent/prompt.types";
import { joinSections } from "../../../shared/sections/join-sections";
import { buildReviewerToolValidation } from "./prompt/tool-validation";
import { buildReviewerIdentity } from "./prompt/identity";
import { buildReviewerWorkflow } from "./prompt/workflow";
import { buildReviewerConstraints, buildReviewerCoreConstraints } from "./prompt/constraints";
import { buildReviewerSystemContext } from "./prompt/system-context";
import { buildReviewerToolsReference } from "./prompt/tools-reference";


export const buildReviewerPrompt = (
  config: WorkflowAgentPromptConfig,
): string => {
  const {
    language,
    systemInfo,
    promptLengthMode = "long",
    toolFormat = DEFAULT_TOOL_FORMAT,
    mode = "balanced",
  } = config;

  if (promptLengthMode === "none") {
    return "";
  }

  const tools = buildReviewerToolsReference(toolFormat);
  const identity = buildReviewerIdentity(language);
  const workflow = buildReviewerWorkflow(mode);
  const mcp = buildRoleMcpSections(config, REVIEWER_TOOLS);
  const context = buildReviewerSystemContext(systemInfo);

  if (promptLengthMode === "short") {
    return joinSections(
      mcp ?? tools,
      identity,
      workflow,
      buildReviewerCoreConstraints(),
      buildLoggingRules(toolFormat, mode),
      `Sub-agent override for LOGGING RULES: you never address the user. Where they say to ask the user, send TYPE: QUESTION, STATUS: BLOCKED to the ${ORCHESTRATOR_META.id}; where they say to ask the user to test, list it under OPEN ISSUES or NOTES.`,
      context
    );
  }

  const validation = buildReviewerToolValidation(toolFormat);
  const constraints = buildReviewerConstraints(toolFormat);

  return joinSections(
    mcp ? "" : validation,
    mcp ?? tools,
    identity,
    workflow,
    constraints,
    buildLoggingRules(toolFormat, mode),
    `Sub-agent override for LOGGING RULES: you never address the user. Where they say to ask the user, send TYPE: QUESTION, STATUS: BLOCKED to the ${ORCHESTRATOR_META.id}; where they say to ask the user to test, list it under OPEN ISSUES or NOTES.`,
    context
  );
};

