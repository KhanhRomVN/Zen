import type { ToolFormat } from "./types";
import { buildRoleFormatReminder } from "../shared/tool-format-reminder";
import { PLANNER_TOOLS } from "./tools-reference";

export const buildPlannerToolFormatReminder = (toolFormat: ToolFormat): string =>
  buildRoleFormatReminder("planner", PLANNER_TOOLS, toolFormat);
