import { buildRoleMcpSections } from "../shared/mcp";
import { REVIEWER_TOOLS } from "./tools-reference";
import { buildLoggingRules } from "../code/logging";
import { DEFAULT_TOOL_FORMAT } from "../shared/types";
import type { WorkflowAgentPromptConfig } from "./types";
import { joinSections } from "./types";
import { buildReviewerToolValidation } from "./tool-validation";
import { buildReviewerIdentity } from "./identity";
import { buildReviewerWorkflow } from "./workflow";
import { buildReviewerConstraints, buildReviewerCoreConstraints } from "./constraints";
import { buildReviewerSystemContext } from "./system-context";
import { buildReviewerToolsReference } from "./tools-reference";

export { buildReviewerIdentity } from "./identity";
export { buildReviewerWorkflow, REVIEW_FORMAT } from "./workflow";
export {
  buildReviewerConstraints,
  buildReviewerCoreConstraints,
} from "./constraints";
export { buildReviewerSystemContext } from "./system-context";
export { buildReviewerToolValidation } from "./tool-validation";
export {
  REVIEWER_TOOLS,
  HANDOFF_TOOL,
  HANDOFF_AGENT,
  buildReviewerToolsReference,
} from "./tools-reference";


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
      "Sub-agent override for LOGGING RULES: you never address the user. Where they say to ask the user, send TYPE: QUESTION, STATUS: BLOCKED to the orchestrator; where they say to ask the user to test, list it under OPEN ISSUES or NOTES.",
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
    "Sub-agent override for LOGGING RULES: you never address the user. Where they say to ask the user, send TYPE: QUESTION, STATUS: BLOCKED to the orchestrator; where they say to ask the user to test, list it under OPEN ISSUES or NOTES.",
    context
  );
};
export { buildReviewerToolFormatReminder } from "./tool-format-reminder";
