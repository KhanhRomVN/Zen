import { buildRoleMcpSections } from "../shared/mcp";
import { TESTER_TOOLS } from "./tools-reference";
import { DEFAULT_TOOL_FORMAT } from "../shared/types";
import type { WorkflowAgentPromptConfig } from "./types";
import { joinSections } from "./types";
import { buildTesterIdentity } from "./identity";
import { buildTesterWorkflow } from "./workflow";
import { buildTesterConstraints, buildTesterCoreConstraints } from "./constraints";
import { buildTesterSystemContext } from "./system-context";
import { buildTesterToolValidation } from "./tool-validation";
import { buildTesterToolsReference } from "./tools-reference";

export { buildTesterIdentity } from "./identity";
export { buildTesterWorkflow, TEST_REPORT_FORMAT } from "./workflow";
export {
  buildTesterConstraints,
  buildTesterCoreConstraints,
} from "./constraints";
export { buildTesterSystemContext } from "./system-context";
export { buildTesterToolValidation } from "./tool-validation";
export {
  TESTER_TOOLS,
  HANDOFF_TOOL,
  HANDOFF_AGENT,
  buildTesterToolsReference,
} from "./tools-reference";


export const buildTesterPrompt = (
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

  const tools = buildTesterToolsReference(toolFormat);
  const identity = buildTesterIdentity(language);
  const workflow = buildTesterWorkflow(mode);
  const mcp = buildRoleMcpSections(config, TESTER_TOOLS);
  const context = buildTesterSystemContext(systemInfo);

  if (promptLengthMode === "short") {
    return joinSections(
      mcp ?? tools,
      identity,
      workflow,
      buildTesterCoreConstraints(),
      context
    );
  }

  const validation = buildTesterToolValidation(toolFormat);
  const constraints = buildTesterConstraints(toolFormat);

  return joinSections(
    mcp ? "" : validation,
    mcp ?? tools,
    identity,
    workflow,
    constraints,
    context
  );
};
export { buildTesterToolFormatReminder } from "./tool-format-reminder";
