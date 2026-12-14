import type { ToolFormat } from "./types";
import { buildRoleFormatReminder } from "../shared/tool-format-reminder";
import { ORCHESTRATOR_TOOLS } from "./tools-reference";

export const buildOrchestratorToolFormatReminder = (toolFormat: ToolFormat): string =>
  buildRoleFormatReminder("orchestrator", ORCHESTRATOR_TOOLS, toolFormat);
