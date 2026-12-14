import { buildRoleMcpSections } from "../shared/mcp";
import { PLANNER_TOOLS } from "./tools-reference";
import { DEFAULT_TOOL_FORMAT } from "../shared/types";
import type { WorkflowAgentPromptConfig } from "./types";
import { joinSections } from "./types";
import { buildPlannerToolValidation } from "./tool-validation";
import { buildPlannerToolsReference } from "./tools-reference";
import { buildPlannerIdentity } from "./identity";
import { buildPlannerWorkflow } from "./workflow";
import {
  buildPlannerConstraints,
  buildPlannerCoreRules,
} from "./constraints";
import { buildPlannerSystemContext } from "./system-context";
import { buildPlannerMessaging } from "./messaging";

export { buildPlannerIdentity } from "./identity";
export { buildPlannerWorkflow, PLAN_FORMAT } from "./workflow";
export {
  buildPlannerConstraints,
  buildPlannerCoreRules,
} from "./constraints";
export { buildPlannerSystemContext } from "./system-context";
export { buildPlannerToolValidation } from "./tool-validation";
export { PLANNER_TOOLS, buildPlannerToolsReference } from "./tools-reference";
export { buildPlannerMessaging } from "./messaging";


export const buildPlannerPrompt = (config: WorkflowAgentPromptConfig): string => {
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

  const tools = buildPlannerToolsReference(toolFormat);
  const identity = buildPlannerIdentity(language, toolFormat);
  const workflow = buildPlannerWorkflow(mode);
  const mcp = buildRoleMcpSections(config, PLANNER_TOOLS);
  const context = buildPlannerSystemContext(systemInfo);

  if (promptLengthMode === "short") {
    return joinSections(
      identity,
      buildPlannerCoreRules(language),
      workflow,
      mcp ?? tools,
      context
    );
  }

  const validation = buildPlannerToolValidation(toolFormat);
  const constraints = buildPlannerConstraints(mode, language, toolFormat);
  const messaging = buildPlannerMessaging(toolFormat);

  return joinSections(
    identity,
    workflow,
    constraints,
    messaging,
    mcp ? "" : validation,
    mcp ?? tools,
    context
  );
};
export { buildPlannerToolFormatReminder } from "./tool-format-reminder";
