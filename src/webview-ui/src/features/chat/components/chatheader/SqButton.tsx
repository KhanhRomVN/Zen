import React from 'react';

// ── Square Icon Button ──
const SqButton: React.FC<{
  title: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ title, active = false, onClick, children }) => {
  const [hov, setHov] = React.useState(false);
  const SIZE = '24px';
  return (
    <button
      onClick={onClick}
      title={title}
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
        color: active
          ? 'var(--vscode-button-background, var(--vscode-textLink-foreground))'
          : 'var(--vscode-icon-foreground, var(--secondary-text))',
        opacity: active ? 1 : hov ? 1 : 0.6,
        transition: 'opacity 0.15s ease',
      }}
    >
      {children}
    </button>
  );
};
