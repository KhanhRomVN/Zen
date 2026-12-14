import type { TERMINAL_STATUS } from "../constants/chat.constants";
import type { Message } from "./message.types";

export type TerminalStatusValue =
  (typeof TERMINAL_STATUS)[keyof typeof TERMINAL_STATUS];

export interface ToolOutputEntry {
  output: string;
  isError: boolean;
  terminalId?: string;
  originalError?: string;
}

export type ToolOutputsState = Record<string, ToolOutputEntry>;

export interface SingleLineReviewEntry {
  action: any;
  actionId: string;
  messageId: string;
  messageObj: Message;
}

export interface DangerousCommandEntry {
  actionId: string;
  commandText: string;
  folderPath?: string;
  reason: string;
}
