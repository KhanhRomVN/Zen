import React from 'react';
import { formatCompactCount } from '@/shared/utils/tokenizer.util';

// ── Usage Circle ──
export const UsageCircle: React.FC<{ pct: number; color: string }> = ({ pct, color }) => {
  const R = 6;
  const circ = 2 * Math.PI * R;
  const dash = Math.min(pct / 100, 1) * circ;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" style={{ flexShrink: 0 }}>
      <circle cx="8" cy="8" r={R} fill="none" stroke="rgba(128,128,128,0.2)" strokeWidth="2.5" />
      <circle
        cx="8"
        cy="8"
        r={R}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeDasharray={`${dash} ${circ}`}
        strokeDashoffset={circ * 0.25}
        strokeLinecap="round"
        transform="rotate(-90 8 8)"
      />
    </svg>
  );
};

// ── Stats Badge ──
export interface StatsBadgeProps {
  chatTokens?: number;
  chatRequests?: number;
  dayTokens?: number | null;
  dayRequests?: number | null;
  usageNum?: number | null;
  usageColor?: string;
  currentTotalTokenConv?: number;
  maxTotalTokenConv?: number;
}

export const StatsBadge: React.FC<StatsBadgeProps> = ({
  chatTokens,
  chatRequests,
  dayTokens,
  dayRequests,
  usageNum,
  usageColor = 'var(--vscode-charts-purple, #a855f7)',
}) => {
  const hasChatStats = chatTokens != null || chatRequests != null;
  const hasDayStats = dayTokens != null || dayRequests != null || usageNum != null;
  const hasAny = hasChatStats || hasDayStats;

  if (!hasAny) return null;

  return (
    <>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '1px 0',
          height: '20px',
          boxSizing: 'border-box',
          cursor: 'default',
          fontSize: '12px',
          color: 'var(--secondary-text)',
          whiteSpace: 'nowrap',
        }}
      >
        {/* tokens */}
        {chatTokens != null && (
          <span>
            <span style={{ color: 'var(--primary-text)' }}>{formatCompactCount(chatTokens)}</span> tok
          </span>
        )}
        {/* messages */}
        {chatRequests != null && (
          <span>
            <span style={{ color: 'var(--primary-text)' }}>{formatCompactCount(chatRequests)}</span> msg
          </span>
        )}
        {/* usage circle + percent */}
        {usageNum != null && (
          <>
            <UsageCircle pct={usageNum} color={usageColor} />
            <span>{Math.round(usageNum)}%</span>
          </>
        )}
      </div>

    </>
  );
};

// ── Badge Icon ──
export const BadgeIcon: React.FC<{ src: string }> = ({ src }) => (
  <span
    style={{
      width: '26px',
      height: '26px',
      flexShrink: 0,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxSizing: 'border-box',
      borderRadius: '4px',
      backgroundColor:
        'color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 8%, transparent)',
      border:
        '1px solid color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 14%, transparent)',
    }}
  >
    <img
      src={src}
      alt="provider"
      style={{
        width: '16px',
        height: '16px',
        borderRadius: '3px',
        objectFit: 'contain',
      }}
      onError={(e) => {
        (e.target as HTMLImageElement).style.display = 'none';
      }}
    />
  </span>
);
