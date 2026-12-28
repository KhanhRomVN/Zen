import { getNextUserMessage } from "./renderer.util";

interface ToolActionStatusInput {
  messageId: string;
  actionIndex: number;
  toolOutputs?: Record<string, any>;
  isActionClicked?: boolean;
  validationError?: unknown;
  allMessages?: any[];
}

export const getToolActionStatus = ({
  messageId,
  actionIndex,
  toolOutputs,
  isActionClicked,
  validationError,
  allMessages,
}: ToolActionStatusInput) => {
  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output: string = outputEntry?.output || "";
  const isError = !!outputEntry?.isError || !!validationError;
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  return {
    actionId,
    outputEntry,
    output,
    isError,
    errorMessage: isError ? output : "",
    nextUserMessage,
    isCompleted: Boolean(isActionClicked || outputEntry || isError || nextUserMessage),
  };
};