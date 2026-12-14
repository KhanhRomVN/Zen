import { buildRoleMcpSections } from "../shared/mcp";
import { ORCHESTRATOR_TOOLS } from "./tools-reference";
import { DEFAULT_TOOL_FORMAT } from "../shared/types";
import type { WorkflowAgentPromptConfig } from "./types";
import { joinSections } from "./types";
import { buildOrchestratorToolValidation } from "./tool-validation";
import { buildOrchestratorToolsReference } from "./tools-reference";
import { buildOrchestratorIdentity } from "./identity";
import { buildOrchestratorWorkflow } from "./workflow";
import {
  buildOrchestratorConstraints,
  buildOrchestratorCoreConstraints,
} from "./constraints";
import { buildOrchestratorSystemContext } from "./system-context";

export { buildOrchestratorIdentity } from "./identity";
export {
  buildOrchestratorWorkflow,
  MAX_REWORK_ROUNDS,
  MESSAGE_FORMAT,
} from "./workflow";
export {
  buildOrchestratorConstraints,
  buildOrchestratorCoreConstraints,
} from "./constraints";
export { buildOrchestratorSystemContext } from "./system-context";
export { buildOrchestratorToolValidation } from "./tool-validation";
export {
  ORCHESTRATOR_TOOLS,
  buildOrchestratorToolsReference,
} from "./tools-reference";
export type { OrchestratorToolName } from "./tools-reference";


export const buildOrchestratorPrompt = (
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

  const identity = buildOrchestratorIdentity(language, toolFormat);
  const workflow = buildOrchestratorWorkflow(mode);
  const tools = buildOrchestratorToolsReference(toolFormat);
  const mcp = buildRoleMcpSections(config, ORCHESTRATOR_TOOLS);
  const context = buildOrchestratorSystemContext(systemInfo);

  if (promptLengthMode === "short") {
    return joinSections(
      identity,
      workflow,
      mcp ?? tools,
      buildOrchestratorCoreConstraints(language, toolFormat),
      context
    );
  }

  const validation = buildOrchestratorToolValidation(toolFormat);
  const constraints = buildOrchestratorConstraints(mode, language, toolFormat);

  return joinSections(
    identity,
    workflow,
    mcp ? "" : validation,
    mcp ?? tools,
    constraints,
    context
  );
};
export { buildOrchestratorToolFormatReminder } from "./tool-format-reminder";
