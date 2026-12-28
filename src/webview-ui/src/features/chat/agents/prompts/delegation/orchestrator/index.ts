import { buildRoleMcpSections } from "../../../shared/mcp/role-sections";
import { ORCHESTRATOR_TOOLS } from "./prompt/tools-reference";
import { DEFAULT_TOOL_FORMAT } from "../../../shared/tools/tool-format";
import type { WorkflowAgentPromptConfig } from "../../../../types/agent/prompt.types";
import { joinSections } from "../../../shared/sections/join-sections";
import { buildOrchestratorToolValidation } from "./prompt/tool-validation";
import { buildOrchestratorToolsReference } from "./prompt/tools-reference";
import { buildOrchestratorIdentity } from "./prompt/identity";
import { buildOrchestratorWorkflow } from "./prompt/workflow";
import {
  buildOrchestratorConstraints,
  buildOrchestratorCoreConstraints,
} from "./prompt/constraints";
import { buildOrchestratorSystemContext } from "./prompt/system-context";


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

