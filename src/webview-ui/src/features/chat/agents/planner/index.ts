import { buildRoleMcpSections } from "../../prompts/shared/mcp";
import { PLANNER_TOOLS } from "./prompt/tools-reference";
import { DEFAULT_TOOL_FORMAT } from "../../prompts/shared/types";
import type { WorkflowAgentPromptConfig } from "./types";
import { joinSections } from "./types";
import { buildPlannerToolValidation } from "./prompt/tool-validation";
import { buildPlannerToolsReference } from "./prompt/tools-reference";
import { buildPlannerIdentity } from "./prompt/identity";
import { buildPlannerWorkflow } from "./prompt/workflow";
import {
  buildPlannerConstraints,
  buildPlannerCoreRules,
} from "./prompt/constraints";
import { buildPlannerSystemContext } from "./prompt/system-context";
import { buildPlannerMessaging } from "./prompt/messaging";

export { buildPlannerIdentity } from "./prompt/identity";
export { buildPlannerWorkflow } from "./prompt/workflow";
export {
  buildPlannerConstraints,
  buildPlannerCoreRules,
} from "./prompt/constraints";
export { buildPlannerSystemContext } from "./prompt/system-context";
export { buildPlannerToolValidation } from "./prompt/tool-validation";
export { PLANNER_TOOLS, buildPlannerToolsReference } from "./prompt/tools-reference";
export { buildPlannerMessaging } from "./prompt/messaging";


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
    // Ghi chú MCP chỉ phủ các rule đứng sau nó, nên phải đặt trước constraints
    mcp ?? "",
    constraints,
    messaging,
    mcp ? "" : validation,
    mcp ? "" : tools,
    context
  );
};

