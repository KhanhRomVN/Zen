import React from 'react';
import { getToolRenderer } from '../../tools';
import { TOOL_REGISTRY } from '../../tools/tool.registry';

interface AgentMessageCardProps {
  from: string;
  body: string;
  dim?: boolean;
  messageId: string;
}

export const AgentMessageCard: React.FC<AgentMessageCardProps> = ({ from, body, dim, messageId }) => {
  const ReceiveMessageRenderer = getToolRenderer(TOOL_REGISTRY.receiveMessage.id);
  return (
    <ReceiveMessageRenderer
      action={{ type: TOOL_REGISTRY.receiveMessage.id, params: { from, body, dim }, rawXml: '' }}
      actionIndex={0}
      messageId={messageId}
      isActionClicked={true}
      fileStatsMap={{}}
      onToolClick={() => {}}
    />
  );
};
