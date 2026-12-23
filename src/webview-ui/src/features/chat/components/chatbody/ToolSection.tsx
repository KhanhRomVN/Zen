/**
 * ------------------------------------------------------------------
 * ToolSection
 * ------------------------------------------------------------------
 * Khối gom nhiều tool call của một lượt trả lời thành một section có
 * thể thu gọn/mở rộng, kèm thanh metadata, badge các loại tool và các
 * hộp xác nhận đọc file nhạy cảm.
 *
 * Main features:
 * - Header hiển thị số tool call và badge theo từng loại tool
 * - Thu gọn/mở rộng nội dung có animation (Reveal)
 * - Mặc định thu gọn
 * - Hiển thị MessageBar khi đang thu gọn và bật metadata bar
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── UI ──
import { ChevronDown, ChevronRight } from 'lucide-react';
import { ToolBadge, TOOL_TYPE_ICON } from '../../tools/shared/tool-row';
import MessageBar from './aimessagebox/MessageBar';
import { Reveal } from '../../tools/shared/reveal';
import SensitiveFileBox from '../../tools/shared/sensitive-file.box';

// ── Hooks ──
import { useSettings } from '@/context/SettingsContext';

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ToolSectionProps {
  barProps?: React.ComponentProps<typeof MessageBar>;
  toolTypes: string[];
  messageIds: string[];
  lead?: React.ReactNode;
  tail?: React.ReactNode;

  children: React.ReactNode;
}

// ─── Component ──────────────────────────────────────────────────────────
const ToolSection: React.FC<ToolSectionProps> = ({
  barProps,
  toolTypes,
  messageIds,
  lead,
  tail,
  children,
}) => {
  // ── State ──
  const [isCollapsed, setIsCollapsed] = React.useState(true);

  // ── Store ──
  const { showMetadataBar } = useSettings();

  // ── Refs ──
  const headerRef = React.useRef<HTMLDivElement>(null);
  const hasToggledRef = React.useRef(false);

  // ── Derived ──
  const icons = Array.from(new Set(toolTypes)).filter((t) => t in TOOL_TYPE_ICON);

  // ── Effects ──

  // ASSUMED: expand đưa header lên đầu vùng nhìn để tool đầu tiên hiện ngay dưới header, không phải scroll xuống
  React.useLayoutEffect(() => {
    if (!hasToggledRef.current) {
      hasToggledRef.current = true;
      return;
    }
    if (!isCollapsed) {
      headerRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [isCollapsed]);

  // ── Render ──
  return (
    <div>
      {showMetadataBar && isCollapsed && barProps && <MessageBar {...barProps} />}
      {lead && <div style={{ marginBottom: '6px' }}>{lead}</div>}
      <div
        ref={headerRef}
        onClick={() => setIsCollapsed((v) => !v)}
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '6px',
          marginTop: showMetadataBar && isCollapsed && barProps && !lead ? '6px' : 0,
          // ASSUMED: MessageBar bên dưới chỉ có padding-top 6px, bù thêm 6px để gap = 12px như phía trên
          marginBottom: showMetadataBar && isCollapsed && !tail ? '6px' : 0,
          cursor: 'pointer',
          userSelect: 'none',
          color: 'var(--secondary-text)',
        }}
      >
        {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        <span style={{ fontSize: '13px' }}>
          {toolTypes.length} tool {toolTypes.length === 1 ? 'call' : 'calls'}
        </span>
        {icons.map((t) => (
          <ToolBadge key={t} toolType={t} />
        ))}
      </div>
      {messageIds.map((id) => (
        <SensitiveFileBox key={id} messageId={id} />
      ))}
      <Reveal open={!isCollapsed}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0,
          }}
        >
          {children}
        </div>
      </Reveal>
      {tail && <div style={{ marginTop: isCollapsed ? 'var(--spacing-md)' : 0 }}>{tail}</div>}
    </div>
  );
};

export default ToolSection;
