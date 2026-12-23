import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { parseReceiveMessage } from './receive-message.parser';

export const receiveMessageTool = {
  id: TOOL_IDS.RECEIVE_MESSAGE,
  title: 'RECEIVE MESSAGE',
  timeout: TOOL_TIMEOUT.poll,
  parse: parseReceiveMessage,
  loadExecutor: async () =>
    new (await import('./receive-message.executor')).ReceiveMessageExecutor(),
  loadRenderer: async () =>
    (await import('./receive-message.renderer')).ReceiveMessageRenderer,
} satisfies ToolDefinition;
