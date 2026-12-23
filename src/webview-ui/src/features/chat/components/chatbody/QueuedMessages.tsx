/**
 * ------------------------------------------------------------------
 * QueuedMessages
 * ------------------------------------------------------------------
 * Hiển thị danh sách tin nhắn đang xếp hàng trong inbox của một agent
 * (các tin từ agent khác chưa được gửi đi).
 *
 * Main features:
 * - Đọc hàng đợi inbox của agent từ workflow store
 * - Hiển thị tiêu đề "Queued messages" kèm số lượng
 * - Render từng tin ở trạng thái pending bằng ReceiveMessageRow
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── UI ──
import { ReceiveMessageRow } from '@/features/chat/tools/receive-message/receive-message.renderer';

// ── Stores ──
import { useWorkflowStore } from '@/features/chat/stores/workflow.store';

// ─── Interfaces ─────────────────────────────────────────────────────────
interface QueuedMessagesProps {
  agentId?: string | null;
}

// ─── Component ──────────────────────────────────────────────────────────
const QueuedMessages: React.FC<QueuedMessagesProps> = ({ agentId }) => {
  // ── Store ──
  const queue = useWorkflowStore((s) => (agentId ? s.inbox[agentId] : undefined));

  // ── Render ──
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