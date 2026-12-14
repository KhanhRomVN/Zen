import type {
  ExecutorContext,
  ExecutorOptions,
  ToolExecutor,
} from "../../types/executor.types";

export class ReceiveMessageExecutor implements ToolExecutor {
  async execute(
    _action: any,
    _context: ExecutorContext,
    _options: ExecutorOptions = {},
  ): Promise<string | null> {
    return "[receive_message] Result: Error - receive_message is delivered by the workflow and cannot be called by an agent. Use send_message instead.";
  }
}