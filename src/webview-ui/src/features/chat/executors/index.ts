export * from "../types/executor.types";

import type { ToolExecutor } from "../types/executor.types";
import { getToolExecutor } from "../tools";

export async function getExecutor(
  actionType: string,
  pendingToolResolvers?: Map<string, (result: string | null) => void>,
  commandStartTimes?: Map<string, number>,
  earlyCommandResults?: Map<string, any>,
): Promise<ToolExecutor | null> {
  return getToolExecutor(actionType, {
    pendingToolResolvers,
    commandStartTimes,
    earlyCommandResults,
  });
}