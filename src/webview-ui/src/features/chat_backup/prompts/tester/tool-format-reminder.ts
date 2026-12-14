import type { ToolFormat } from "./types";
import { buildRoleFormatReminder } from "../shared/tool-format-reminder";
import { TESTER_TOOLS } from "./tools-reference";

export const buildTesterToolFormatReminder = (toolFormat: ToolFormat): string =>
  buildRoleFormatReminder("tester", TESTER_TOOLS, toolFormat);
