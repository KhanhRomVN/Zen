import { buildRoleMcpSections } from "../../prompts/shared/mcp";
import { ORCHESTRATOR_TOOLS } from "./prompt/tools-reference";
import { DEFAULT_TOOL_FORMAT } from "../../prompts/shared/types";
import type { WorkflowAgentPromptConfig } from "./types";
import { joinSections } from "./types";
import { buildOrchestratorToolValidation } from "./prompt/tool-validation";
import { buildOrchestratorToolsReference } from "./prompt/tools-reference";
import { buildOrchestratorIdentity } from "./prompt/identity";
import { buildOrchestratorWorkflow } from "./prompt/workflow";
import {
  buildOrchestratorConstraints,
  buildOrchestratorCoreConstraints,
} from "./prompt/constraints";
import { buildOrchestratorSystemContext } from "./prompt/system-context";

export { buildOrchestratorIdentity } from "./prompt/identity";
export {
  buildOrchestratorWorkflow,
  MAX_REWORK_ROUNDS,
} from "./prompt/workflow";
export {
  buildOrchestratorConstraints,
  buildOrchestratorCoreConstraints,
} from "./prompt/constraints";
export { buildOrchestratorSystemContext } from "./prompt/system-context";
export { buildOrchestratorToolValidation } from "./prompt/tool-validation";
export {
  ORCHESTRATOR_TOOLS,
  buildOrchestratorToolsReference,
} from "./prompt/tools-reference";
export type { OrchestratorToolName } from "./prompt/tools-reference";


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

