import { Inbox } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../types/tool/tool-definition';
import { parseReceiveMessage } from './receive-message.parser';

export const receiveMessageTool = {
  id: 'receive_message' as const,
  icon: { Icon: Inbox, color: '#ff79c6' },
  title: 'RECEIVE MESSAGE',
  timeout: TOOL_TIMEOUT.poll,
  parse: parseReceiveMessage,
  loadExecutor: async () =>
    new (await import('./receive-message.executor')).ReceiveMessageExecutor(),
  loadRenderer: async () =>
    (await import('./receive-message.renderer')).ReceiveMessageRenderer,
} satisfies ToolDefinition;
