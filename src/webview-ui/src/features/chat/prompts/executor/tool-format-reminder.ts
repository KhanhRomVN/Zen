import type { ToolFormat } from "./types";
import { buildRoleFormatReminder } from "../shared/tool-format-reminder";
import { EXECUTOR_TOOLS } from "./tools-list";

export const buildExecutorToolFormatReminder = (toolFormat: ToolFormat): string =>
  buildRoleFormatReminder("executor", EXECUTOR_TOOLS, toolFormat);
