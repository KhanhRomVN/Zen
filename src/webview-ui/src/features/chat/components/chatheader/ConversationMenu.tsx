import React from 'react';

// ── Conversation Menu (3-dot) ──
interface ConversationMenuProps {
  onCopyAsMarkdown?: () => void;
  onCopyAsJson?: () => void;
  onDelete?: () => void;
  onExportAsJson?: () => void;
  onSearch?: () => void;
}

export const ConversationMenu: React.FC<ConversationMenuProps> = ({
  onCopyAsMarkdown,
  onCopyAsJson,
  onDelete,
  onExportAsJson,
  onSearch,
}) => {
  const [open, setOpen] = React.useState(false);
  const [hov, setHov] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const items: {
    label: string;
    icon: React.ReactNode;
    action?: () => void;
    danger?: boolean;
    sep?: boolean;
  }[] = [
    {
      label: 'Search in chat',
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m21 21-4.3-4.3" />
          <circle cx="11" cy="11" r="8" />
        </svg>
      ),
      action: onSearch,
    },
    {
      label: 'Copy as Markdown',
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
      ),
      action: onCopyAsMarkdown,
    },
    {
      label: 'Copy as JSON',
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
      ),
      action: onCopyAsJson,
    },
    {
      label: 'Export as JSON',
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" x2="12" y1="15" y2="3" />
        </svg>
      ),
      action: onExportAsJson,
    },
    {
      label: 'Delete Conversation',
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </svg>
      ),
      action: onDelete,
      danger: true,
      sep: true,
    },
  ];

  const SIZE = '24px';
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        title="More options"
        onMouseEnter={() => setHov(true)}
        onMouseLeave={() => setHov(false)}
        style={{
          width: SIZE,
          height: SIZE,
          padding: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          borderRadius: '4px',
          border: 'none',
          outline: 'none',
          cursor: 'pointer',
          background: 'transparent',
          color: open
            ? 'var(--vscode-button-background, var(--vscode-textLink-foreground))'
            : 'var(--vscode-icon-foreground, var(--secondary-text))',
          opacity: open || hov ? 1 : 0.6,
          transition: 'opacity 0.15s ease',
        }}
      >
        {/* vertical ellipsis */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="5" r="1" />
          <circle cx="12" cy="12" r="1" />
          <circle cx="12" cy="19" r="1" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            right: 0,
            zIndex: 9999,
            backgroundColor:
              'var(--vscode-menu-background, var(--vscode-editorWidget-background, #1e1e1e))',
            border: '1px solid var(--vscode-menu-border, var(--vscode-widget-border, #454545))',
            borderRadius: '6px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
            minWidth: '180px',
            padding: '4px 0',
            overflow: 'hidden',
          }}
        >
          {items.map((item) => (
            <React.Fragment key={item.label}>
              {item.sep && (
                <div
                  style={{
                    height: '1px',
                    backgroundColor: 'var(--vscode-widget-border, rgba(255,255,255,0.08))',
                    margin: '4px 0',
                  }}
                />
              )}
              <button
                onClick={() => {
                  setOpen(false);
                  item.action?.();
                }}
                disabled={!item.action}
                style={{
                  width: '100%',
                  padding: '6px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'transparent',
                  border: 'none',
                  cursor: item.action ? 'pointer' : 'not-allowed',
                  color: item.danger
                    ? 'var(--vscode-editorError-foreground, #ef4444)'
                    : 'var(--vscode-menu-foreground, var(--vscode-foreground))',
                  fontSize: '12px',
                  textAlign: 'left',
                  opacity: item.action ? 1 : 0.4,
                  transition: 'background 0.1s ease',
                }}
                onMouseEnter={(e) => {
                  if (item.action)
                    e.currentTarget.style.backgroundColor = item.danger
                      ? 'color-mix(in srgb, var(--vscode-editorError-foreground, #ef4444) 12%, transparent)'
                      : 'var(--vscode-menu-selectionBackground, rgba(255,255,255,0.06))';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <span
                  style={{
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {item.icon}
                </span>
                {item.label}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};
