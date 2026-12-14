import type { ToolOutput } from "./tool_outputs.types";

// Extension service port - methods executors actually use
export interface ExtensionServicePort {
  postMessage(message: any): void;
  addMessageListener(handler: (event: MessageEvent) => void): void;
  removeMessageListener(handler: (event: MessageEvent) => void): void;
}

// Message dispatcher port - methods executors actually use
export interface MessageDispatcherPort {
  register(
    requestId: string,
    handler: (msg: any) => boolean | void,
    timeoutMs: number,
    onTimeout: () => void
  ): () => void;
}

// Executor context - shared state and dependencies
export interface ExecutorContext {
  setToolOutputs: React.Dispatch<
    React.SetStateAction<Record<string, ToolOutput>>
  >;
  conversationIdRef?: React.MutableRefObject<string>;
  getToolTimeout: (actionType: string) => number;
  extensionService: ExtensionServicePort;
  messageDispatcher: MessageDispatcherPort;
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
