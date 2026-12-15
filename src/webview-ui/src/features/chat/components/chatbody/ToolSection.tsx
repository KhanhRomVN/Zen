import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

// COMPONENTS
import { ToolBadge, TOOL_TYPE_ICON } from '../../tools/shared/tool-row';
import MessageBar from './aimessagebox/MessageBar';
import { Reveal } from '../../tools/shared/reveal';
import SensitiveReadBox from '../../tools/read-file/read-file.sensitive-box';
import { useSettings } from '@/context/SettingsContext';

interface ToolSectionProps {
  barProps?: React.ComponentProps<typeof MessageBar>;
  toolTypes: string[];
  messageIds: string[];
  lead?: React.ReactNode;
  tail?: React.ReactNode;
  collapseOnMount?: boolean;
  children: React.ReactNode;
}

const ToolSection: React.FC<ToolSectionProps> = ({
  barProps,
  toolTypes,
  messageIds,
  lead,
  tail,
  collapseOnMount = false,
  children,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(!collapseOnMount);
  const { showMetadataBar } = useSettings();
  const icons = Array.from(new Set(toolTypes)).filter((t) => t in TOOL_TYPE_ICON);
  const headerRef = React.useRef<HTMLDivElement>(null);
  const hasToggledRef = React.useRef(false);

  // ASSUMED: section vừa thay thế các tool row đang hiện rời nên mount ở trạng thái mở rồi thu lại có animation, tránh nhấp nháy
  React.useEffect(() => {
    if (!collapseOnMount) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setIsCollapsed(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);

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
        <SensitiveReadBox key={id} messageId={id} />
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
