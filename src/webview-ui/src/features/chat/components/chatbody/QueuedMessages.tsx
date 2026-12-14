import React from 'react';
import { useWorkflowStore } from '@/features/chat/stores/workflow.store';
import { ReceiveMessageRow } from '@/features/chat/tools/receive-message/receive-message.renderer';

interface QueuedMessagesProps {
  agentId?: string | null;
}

const QueuedMessages: React.FC<QueuedMessagesProps> = ({ agentId }) => {
  const queue = useWorkflowStore((s) => (agentId ? s.inbox[agentId] : undefined));

  if (!queue || queue.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '8px 0' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '0 2px',
          fontSize: '10px',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '.08em',
          color: 'var(--secondary-text)',
          opacity: 0.75,
        }}
      >
        <span>Queued messages</span>
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{queue.length}</span>
      </div>
      {queue.map((item, i) => (
        <ReceiveMessageRow key={`${i}-${item.from}`} from={item.from} body={item.content} pending />
      ))}
    </div>
  );
};

export default React.memo(QueuedMessages);