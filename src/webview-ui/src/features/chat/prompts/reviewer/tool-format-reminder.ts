import type { ToolFormat } from "./types";
import { buildRoleFormatReminder } from "../shared/tool-format-reminder";
import { REVIEWER_TOOLS } from "./tools-reference";

export const buildReviewerToolFormatReminder = (toolFormat: ToolFormat): string =>
  buildRoleFormatReminder("reviewer", REVIEWER_TOOLS, toolFormat);
