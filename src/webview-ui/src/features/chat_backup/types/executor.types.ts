import type { ToolOutput } from "./tool_outputs.types";
import {
  extensionService,
  messageDispatcher,
} from "@/shared/platform/extension.service";


// Executor context - shared state and dependencies
export interface ExecutorContext {
  setToolOutputs: React.Dispatch<
    React.SetStateAction<Record<string, ToolOutput>>
  >;
  conversationIdRef?: React.MutableRefObject<string>;
  getToolTimeout: (actionType: string) => number;
  extensionService: typeof extensionService;
  messageDispatcher: typeof messageDispatcher;
  pendingToolResolvers?: Map<string, (result: string | null) => void>;
  commandStartTimes?: Map<string, number>;
  earlyCommandResults?: Map<string, any>;
  responseNumber?: number;
  workflowAgentId?: string | null;
}

// Base executor interface
export interface ToolExecutor {
  execute(
    action: any,
    context: ExecutorContext,
    options?: ExecutorOptions,
  ): Promise<string | null>;
}

// Executor options
export interface ExecutorOptions {

  bypassIgnore?: boolean;
}
