/**
 * ------------------------------------------------------------------
 * ChatHeader
 * ------------------------------------------------------------------
 * Thanh tiêu đề của giao diện chat, hiển thị thông tin cuộc hội thoại hiện tại
 * bao gồm tiêu đề, model đang sử dụng, tài khoản và thống kê token/request.
 * Cung cấp menu hành động (copy, export, delete) và tìm kiếm trong chat.
 *
 * Main features:
 * - Hiển thị tiêu đề cuộc trò chuyện (từ metadata hoặc trích xuất từ message đầu tiên)
 * - Hiển thị favicon, tên provider/model và email tài khoản
 * - Badge thống kê tokens/requests với tooltip chi tiết khi hover
 * - Menu 3 chấm cho các hành động: Copy Markdown/JSON, Export, Delete
 * - Nút tìm kiếm nhanh trong nội dung chat
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ─
import React, { useMemo } from 'react';

// ── Hooks ─
import { useAccountStats } from '@/shared/hooks/useAccountStats';
import { useSettings } from '@/context/SettingsContext';
import { useContextUsage } from '../hooks/messages/useContextUsage';
import { useChatTokenStats } from '../hooks/messages/useChatTokenStats';
import { Trash2, X } from 'lucide-react';
import ConfirmDrawer from './ConfirmDrawer';
import { useConversationMenuActions } from '../hooks/conversation/useConversationMenuActions';
import type { ChatSessionState } from '../hooks/llm/useChatSession';
import type { useUIState } from '../hooks/ui/useUIState';

// ── Stores ─
import { isAgentInCurrentWorkflow, useWorkflowStore } from '@/features/chat/stores/workflow.store';
import { AGENT_TYPE_COLORS, ORCHESTRATOR_AGENT } from '@/features/chat/types/agents.types';
import { FOCUS_AGENT_PANEL_EVENT } from '@/features/chat/tools/create-agent/create-agent.executor';
import { CLOSE_AGENT_PANEL_EVENT } from '@/features/chat/tools/delete-agent/delete-agent.executor';

// ── Components ─

// ── Utils ─
import {
  PROMPT_LENGTH_COLOR,
  PROMPT_LENGTH_LABEL,
  fmt,
  extractFirstUserMessage,
  getFaviconUrl,
} from '@/features/chat/utils/chat_header.util';

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ChatHeaderProps {
  displayedModel: any;
  currentAccount: any;
  setCurrentAccount: (account: any) => void;

  messages?: any[];
  conversationTitle?: string;
  /** Badge loại agent hiển thị cạnh title (chỉ sub-agent) */
  agentBadge?: { label: string; color: string };
  currentConversationId?: string | null;
  currentTaskName: string | null;

  promptLengthMode?: 'none' | 'short' | 'medium' | 'long';
  systemPromptMode?: string;

  contextUsage: { prompt: number; completion: number; total: number };
  chatTokens?: number;
  chatRequests?: number;

  isSearchOpen: boolean;
  setIsSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  searchQuery: string;
  setSearchQuery: (value: string) => void;

  onCopyAsMarkdown?: () => void;
  onCopyAsJson?: () => void;
  onDeleteConversation?: () => void;
  onExportAsJson?: () => void;
}

// ─── Sub-components ─────────────────────────────────────────────────────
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

// ── Conversation Menu (3-dot) ──
interface ConversationMenuProps {
  onCopyAsMarkdown?: () => void;
  onCopyAsJson?: () => void;
  onDelete?: () => void;
  onExportAsJson?: () => void;
  onSearch?: () => void;
}

const ConversationMenu: React.FC<ConversationMenuProps> = ({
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

// ── Usage Circle ──
const UsageCircle: React.FC<{ pct: number; color: string }> = ({ pct, color }) => {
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
interface StatsBadgeProps {
  chatTokens?: number;
  chatRequests?: number;
  dayTokens?: number | null;
  dayRequests?: number | null;
  usageNum?: number | null;
  usageColor?: string;
  promptLengthMode?: string;
  systemPromptMode?: string;
}

const StatsBadge: React.FC<StatsBadgeProps> = ({
  chatTokens,
  chatRequests,
  dayTokens,
  dayRequests,
  usageNum,
  usageColor = 'var(--vscode-charts-purple, #a855f7)',
  promptLengthMode,
  systemPromptMode,
}) => {
  const [tooltipPos, setTooltipPos] = React.useState<{
    x: number;
    y: number;
  } | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);

  const handleMouseEnter = () => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setTooltipPos({ x: Math.max(rect.right, 216), y: rect.bottom + 6 });
  };
  const handleMouseLeave = () => setTooltipPos(null);

  const hasChatStats = chatTokens != null || chatRequests != null;
  const hasDayStats = dayTokens != null || dayRequests != null || usageNum != null;
  const hasAny = hasChatStats || hasDayStats;

  if (!hasAny) return null;

  const plLabel = promptLengthMode
    ? (PROMPT_LENGTH_LABEL[promptLengthMode] ?? promptLengthMode)
    : '—';
  const plColor = promptLengthMode
    ? (PROMPT_LENGTH_COLOR[promptLengthMode] ?? '#64748b')
    : '#64748b';

  return (
    <>
      <div
        ref={ref}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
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
            <span style={{ color: 'var(--primary-text)' }}>{fmt(chatTokens)}</span> tok
          </span>
        )}
        {/* messages */}
        {chatRequests != null && (
          <span>
            <span style={{ color: 'var(--primary-text)' }}>{fmt(chatRequests)}</span> msg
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

      {/* ── Custom tooltip ── */}
      {tooltipPos && (
        <div
          style={{
            position: 'fixed',
            left: tooltipPos.x,
            top: tooltipPos.y,
            transform: 'translateX(-100%)',
            zIndex: 99999,
            backgroundColor: 'var(--sidebar-bg, var(--input-bg))',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            padding: '10px 12px',
            minWidth: '200px',
            boxShadow: '0 4px 24px rgba(0,0,0,0.28)',
            pointerEvents: 'none',
            fontSize: '11px',
            color: 'var(--vscode-foreground)',
            lineHeight: 1.5,
          }}
        >
          {/* ── This conversation ── */}
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              opacity: 0.5,
              marginBottom: '5px',
            }}
          >
            This conversation
          </div>
          <TooltipRow
            icon="token"
            label="Tokens"
            value={chatTokens != null ? fmt(chatTokens) : '—'}
          />
          <TooltipRow
            icon="req"
            label="Messages"
            value={chatRequests != null ? String(chatRequests) : '—'}
          />

          {/* ── Account (day) ── */}
          <div
            style={{
              height: '1px',
              backgroundColor: 'rgba(255,255,255,0.07)',
              margin: '7px 0',
            }}
          />
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              opacity: 0.5,
              marginBottom: '5px',
            }}
          >
            Account (day)
          </div>
          <TooltipRow
            icon="token"
            label="Tokens"
            value={dayTokens != null ? fmt(dayTokens) : '—'}
          />
          <TooltipRow
            icon="req"
            label="Messages"
            value={dayRequests != null ? String(dayRequests) : '—'}
          />
          <TooltipRow
            icon="usage"
            label="Usage"
            value={usageNum != null ? `${usageNum.toFixed(1)}%` : '—'}
            valueColor={usageColor}
          />

          {/* ── Config ── */}
          <div
            style={{
              height: '1px',
              backgroundColor: 'rgba(255,255,255,0.07)',
              margin: '7px 0',
            }}
          />
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              opacity: 0.5,
              marginBottom: '5px',
            }}
          >
            Config
          </div>
          <TooltipRow icon="pl" label="Prompt Length" value={plLabel} valueColor={plColor} />
          {systemPromptMode && <TooltipRow icon="cs" label="Code Style" value={systemPromptMode} />}
        </div>
      )}
    </>
  );
};

// ── Badge Icon ──
const BadgeIcon: React.FC<{ src: string }> = ({ src }) => (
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

// ── Stats Row (stats | Sub-agent badge + list) ──
const SUB_AGENT_ROW_HEIGHT = 40;
const SUB_AGENT_MAX_VISIBLE = 5;
const SECTION_BORDER_TOP =
  '1px solid color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 40%, transparent)';
const FOCUS_OUTLINE =
  '1px dashed var(--vscode-button-background, var(--vscode-textLink-foreground))';

const StatsRow: React.FC<StatsBadgeProps> = (props) => {
  const agents = useWorkflowStore((s) => s.agents);
  const openAgentIds = useWorkflowStore((s) => s.openAgentIds);
  const configs = useWorkflowStore((s) => s.configs);
  const agentStats = useWorkflowStore((s) => s.stats);
  const subAgents = React.useMemo(
    () =>
      agents.filter(
        (a) =>
          a.id !== ORCHESTRATOR_AGENT.id &&
          openAgentIds.includes(a.id) &&
          isAgentInCurrentWorkflow(a),
      ),
    [agents, openAgentIds],
  );
  const [open, setOpen] = React.useState(false);
  const [badgeFocused, setBadgeFocused] = React.useState(false);
  const [activeId, setActiveId] = React.useState<string>(ORCHESTRATOR_AGENT.id);

  const rows = React.useMemo(() => {
    const getIcon = (id: string): string => {
      const model = configs[id]?.model;
      return getFaviconUrl(model?.providerId ?? model?.provider_id ?? '');
    };
    const getUsage = (id: string): number | null => {
      const usage = configs[id]?.account?.usage;
      return usage != null && !Number.isNaN(Number(usage)) ? Number(usage) : null;
    };
    const getDetail = (id: string): string => {
      const model = configs[id]?.model;
      const account = configs[id]?.account;
      return [
        model?.providerId ?? model?.provider_id,
        model?.modelId ?? model?.id,
        account?.email,
      ]
        .filter(Boolean)
        .join(' · ');
    };
    return [
      {
        id: ORCHESTRATOR_AGENT.id as string,
        label: 'orchestrator',
        name: 'Orchestrator',
        title: 'Orchestrator',
        color: ORCHESTRATOR_AGENT.color,
        closable: false,
        detail: getDetail(ORCHESTRATOR_AGENT.id as string),
        icon: getIcon(ORCHESTRATOR_AGENT.id as string),
        usage: getUsage(ORCHESTRATOR_AGENT.id as string),
        stats: agentStats[ORCHESTRATOR_AGENT.id as string],
      },
      ...subAgents.map((a) => {
        const label = a.type;
        const typeName = `${a.type.charAt(0).toUpperCase()}${a.type.slice(1)}`;
        return {
          id: a.id as string,
          label,
          name: a.name,
          title: `${typeName} - ${a.name}`,
          color: AGENT_TYPE_COLORS[a.type],
          closable: true,
          detail: getDetail(a.id as string),
          icon: getIcon(a.id as string),
          usage: getUsage(a.id as string),
          stats: agentStats[a.id as string],
        };
      }),
    ];
  }, [subAgents, configs, agentStats]);

  React.useEffect(() => {
    const onFocus = (e: Event) => {
      const { agentId } = (e as CustomEvent).detail ?? {};
      if (agentId) setActiveId(agentId);
    };
    const onClose = (e: Event) => {
      const { agentId } = (e as CustomEvent).detail ?? {};
      setActiveId((cur) => (cur === agentId ? ORCHESTRATOR_AGENT.id : cur));
    };
    window.addEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
    window.addEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
    return () => {
      window.removeEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
      window.removeEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
    };
  }, []);

  const selectRow = (row: (typeof rows)[number]) => {
    window.dispatchEvent(
      new CustomEvent(FOCUS_AGENT_PANEL_EVENT, {
        detail: { agentId: row.id, title: row.title },
      }),
    );
    setOpen(false);
  };

  const [pendingCloseId, setPendingCloseId] = React.useState<string | null>(null);
  const pendingCloseRow = rows.find((r) => r.id === pendingCloseId);

  const closeRow = (id: string) => {
    window.dispatchEvent(new CustomEvent(CLOSE_AGENT_PANEL_EVENT, { detail: { agentId: id } }));
    useWorkflowStore.getState().removeAgent(id);
  };

  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          minWidth: 0,
        }}
      >
        <StatsBadge {...props} />
        <div style={{ flex: 1 }} />
        <button
          onClick={() => setOpen((v) => !v)}
          onFocus={() => setBadgeFocused(true)}
          onBlur={() => setBadgeFocused(false)}
          title="Danh sách sub-agent"
          style={{
            outline: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            height: '20px',
            padding: '1px 7px',
            boxSizing: 'border-box',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            color: open
              ? 'var(--vscode-button-background, var(--vscode-textLink-foreground))'
              : 'var(--secondary-text)',
            backgroundColor:
              'color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 8%, transparent)',
            border:
              open || badgeFocused
                ? FOCUS_OUTLINE
                : '1px solid color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 14%, transparent)',
          }}
        >
          Sub-agent {subAgents.length}
        </button>
      </div>

      {open && (
        <div
          style={{
            borderTop: SECTION_BORDER_TOP,
            margin: '0 -16px -11px',
            borderRadius: 0,
            maxHeight: `${SUB_AGENT_MAX_VISIBLE * SUB_AGENT_ROW_HEIGHT}px`,
            overflowY: 'auto',
          }}
        >
          {rows.map((row) => {
            const active = row.id === activeId;
            return (
              <div
                key={row.id}
                role="button"
                tabIndex={0}
                title={row.title}
                onClick={() => selectRow(row)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectRow(row);
                  }
                }}
                style={{
                  height: `${SUB_AGENT_ROW_HEIGHT}px`,
                  boxSizing: 'border-box',
                  padding: '0 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  whiteSpace: 'nowrap',
                  color: active ? 'var(--primary-text)' : 'var(--secondary-text)',
                  backgroundColor: active
                    ? 'var(--vscode-menu-selectionBackground, rgba(255,255,255,0.06))'
                    : 'transparent',
                }}
              >
                <BadgeIcon src={row.icon} />
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        fontWeight: 600,
                        color: 'var(--primary-text)',
                      }}
                    >
                      {row.name}
                    </span>
                    <span
                      style={{
                        marginLeft: 'auto',
                        flexShrink: 0,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        fontSize: '10px',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '.06em',
                        color: row.color,
                        background: `color-mix(in srgb, ${row.color} 16%, transparent)`,
                      }}
                    >
                      {row.label}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      minWidth: 0,
                      fontSize: '11px',
                      opacity: 0.7,
                    }}
                  >
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {row.detail || 'no model'}
                    </span>
                    <span style={{ flexShrink: 0 }}>
                      {[
                        row.stats ? `${row.stats.tokens.toLocaleString()} tok` : null,
                        row.stats ? `${row.stats.messages} msg` : null,
                        row.usage != null ? `${Math.round(row.usage)}%` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                </div>
                {row.closable && (
                  <button
                    type="button"
                    title="Đóng agent"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingCloseId(row.id);
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor =
                        'color-mix(in srgb, var(--vscode-button-background) 28%, transparent)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor =
                        'color-mix(in srgb, var(--vscode-button-background) 14%, transparent)';
                    }}
                    style={{
                      flexShrink: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '20px',
                      height: '20px',
                      padding: 0,
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      color: 'var(--vscode-button-background)',
                      backgroundColor:
                        'color-mix(in srgb, var(--vscode-button-background) 14%, transparent)',
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDrawer
        open={!!pendingCloseRow}
        icon={<Trash2 size={18} />}
        title={`Xóa agent ${pendingCloseRow?.name ?? ''}?`}
        description="Agent sẽ bị đóng và xóa khỏi workflow hiện tại."
        confirmLabel="Xóa"
        tone="danger"
        onCancel={() => setPendingCloseId(null)}
        onConfirm={() => {
          if (pendingCloseId) closeRow(pendingCloseId);
          setPendingCloseId(null);
        }}
      />
    </>
  );
};

// ── Tooltip Row Helper ──
const TooltipRow: React.FC<{
  icon: string;
  label: string;
  value: string;
  valueColor?: string;
}> = ({ icon, label, value, valueColor }) => {
  const iconEl = (() => {
    if (icon === 'token')
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--vscode-editorWarning-foreground,#f97316)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="8" cy="8" r="6" />
          <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
          <path d="M7 6h1v4" />
          <path d="m16.71 13.88.7.71-2.82 2.82" />
        </svg>
      );
    if (icon === 'req')
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--vscode-testing-iconPassed,#22c55e)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      );
    if (icon === 'usage')
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--vscode-charts-purple,#a855f7)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 3v18h18" />
          <path d="m19 9-5 5-4-4-3 3" />
        </svg>
      );
    if (icon === 'pl')
      return (
        <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
          <rect x="1" y="11" width="3" height="3" rx="0.75" fill="currentColor" opacity="0.6" />
          <rect x="6" y="8" width="3" height="6" rx="0.75" fill="currentColor" opacity="0.6" />
          <rect x="11" y="5" width="3" height="9" rx="0.75" fill="currentColor" opacity="0.6" />
        </svg>
      );
    // cs, fallback
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    );
  })();

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        marginBottom: '3px',
      }}
    >
      <span
        style={{
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
          opacity: 0.7,
        }}
      >
        {iconEl}
      </span>
      <span style={{ opacity: 0.7, flex: 1 }}>{label}</span>
      <span
        style={{
          fontWeight: 600,
          color: valueColor ?? 'var(--vscode-foreground)',
        }}
      >
        {value}
      </span>
    </div>
  );
};

// ─── Component ─────────────────────────────────────────────────────────
const ChatHeaderView: React.FC<ChatHeaderProps> = ({
  displayedModel,
  currentAccount,
  setCurrentAccount,
  conversationTitle,
  agentBadge,
  currentConversationId,
  currentTaskName,
  promptLengthMode,
  systemPromptMode,
  contextUsage,
  chatTokens,
  chatRequests,
  isSearchOpen,
  setIsSearchOpen,
  searchQuery,
  setSearchQuery,
  onCopyAsMarkdown,
  onCopyAsJson,
  onDeleteConversation,
  onExportAsJson,
  messages,
}) => {
  // ── Hooks ──
  useAccountStats({
    accountId: currentAccount?.id,
    onStats: (freshAccount) => {
      setCurrentAccount((prev: any) => ({ ...prev, ...freshAccount }));
    },
  });

  // ── Derived ──
  const providerId = displayedModel?.providerId || '';
  const faviconUrl = getFaviconUrl(providerId, displayedModel?.favicon);

  const usageNum = currentAccount?.usage != null ? Number(currentAccount.usage) : null;
  const usageColor =
    usageNum == null
      ? 'var(--vscode-charts-purple, #a855f7)'
      : usageNum >= 90
        ? 'var(--vscode-editorError-foreground, #ef4444)'
        : usageNum >= 70
          ? 'var(--vscode-editorWarning-foreground, #f97316)'
          : 'var(--vscode-charts-purple, #a855f7)';

  const dayRequests = currentAccount?.period_requests ?? null;
  const dayTokens = currentAccount?.period_tokens ?? null;

  const derivedTitle = React.useMemo(() => {
    const firstMsgTitle = extractFirstUserMessage(messages || []);

    if (conversationTitle) return conversationTitle;
    if (currentTaskName) return currentTaskName;
    // Fallback for req1 when no title is set yet
    return firstMsgTitle || 'Untitled';
  }, [conversationTitle, currentTaskName, messages]);

  const displayTitle = derivedTitle;

  // ── Render ─
  return (
    <div
      style={{
        borderBottom: '1px solid var(--border-color)',
        backgroundColor: 'var(--primary-bg)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* ── Wrapper: padding chung cho cả 2 rows ── */}
      <div
        style={{
          padding: '11px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        {/* ── Badge icon chung cho row 1 + row 2 ── */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            minWidth: 0,
          }}
        >
          <BadgeIcon src={faviconUrl} />
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            {/* ── Row 1: title | [Search] [3-dot] ── */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                minWidth: 0,
              }}
            >
              {/* title */}
              <span
                title={displayTitle}
                style={{
                  flex: agentBadge ? '0 1 auto' : 1,
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--primary-text)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  minWidth: 0,
                }}
              >
                {displayTitle}
              </span>
              {agentBadge && (
                <span
                  style={{
                    flexShrink: 0,
                    padding: '1px 6px',
                    borderRadius: '4px',
                    fontSize: '10px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '.06em',
                    color: agentBadge.color,
                    background: `color-mix(in srgb, ${agentBadge.color} 16%, transparent)`,
                  }}
                >
                  {agentBadge.label}
                </span>
              )}
            </div>

            {/* ── Row 2: provider/model · email (1 dòng, ellipsis ở cuối width) ── */}
            <div
              style={{
                marginTop: '-3px',
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontSize: '11px',
                color: 'var(--secondary-text)',
              }}
            >
              <span>
                {displayedModel?.providerId || '?'}/{displayedModel?.id || 'chat'}
              </span>
              {currentAccount?.email && (
                <span
                  title={currentAccount.email}
                  style={{ marginLeft: '6px', fontStyle: 'italic' }}
                >
                  {currentAccount.email}
                </span>
              )}
            </div>
          </div>

          {/* 3-dot: giữa 2 dòng, cùng cấp BadgeIcon */}
          <ConversationMenu
            onCopyAsMarkdown={onCopyAsMarkdown}
            onCopyAsJson={onCopyAsJson}
            onDelete={onDeleteConversation}
            onExportAsJson={onExportAsJson}
            onSearch={() => {
              setIsSearchOpen((v) => !v);
              if (isSearchOpen) setSearchQuery('');
            }}
          />
        </div>
        {/* end row 2 */}

        {/* ── Row 3: stats | Sub-agent ── */}
        <StatsRow
          chatTokens={chatTokens}
          chatRequests={chatRequests}
          dayTokens={dayTokens}
          dayRequests={dayRequests}
          usageNum={usageNum}
          usageColor={usageColor}
          promptLengthMode={promptLengthMode}
          systemPromptMode={systemPromptMode}
        />
      </div>
      {/* end wrapper */}
    </div>
  );
};

// ─── Container ──────────────────────────────────────────────────────────
interface ChatHeaderContainerProps {
  session: ChatSessionState;
  displayedModel: any;
  ui: ReturnType<typeof useUIState>;
  onBack: (contentToReturn?: string) => void;
}

const ChatHeader: React.FC<ChatHeaderContainerProps> = ({
  session,
  displayedModel,
  ui,
  onBack,
}) => {
  const { promptLengthMode, systemPromptMode } = useSettings();
  const { messages, parsedMessages, currentConversationId } = session;

  const contextUsage = useContextUsage(messages);
  const chatStats = useChatTokenStats(
    messages,
    session.providers,
    session.currentModel?.providerId,
  );

  const workflowAgents = useWorkflowStore((s) => s.agents);
  const workflowAgent = useMemo(
    () =>
      session.workflowAgentId === ORCHESTRATOR_AGENT.id
        ? ORCHESTRATOR_AGENT
        : session.workflowAgentId
          ? workflowAgents.find((a) => a.id === session.workflowAgentId)
          : undefined,
    [workflowAgents, session.workflowAgentId],
  );
  const isSubAgent = !!workflowAgent && workflowAgent.id !== ORCHESTRATOR_AGENT.id;

  const currentTaskName = useMemo(() => {
    for (let i = parsedMessages.length - 1; i >= 0; i--) {
      const msg = parsedMessages[i];
      if (msg.isCancelled) continue;
      if (msg.role === 'user') break;
      if (msg.role === 'assistant' && msg.parsed.taskName)
        return msg.parsed.taskName;
    }
    return null;
  }, [parsedMessages]);

  const {
    handleCopyAsMarkdown,
    handleCopyAsJson,
    handleExportAsJson,
    handleDeleteConversation,
  } = useConversationMenuActions({
    messages,
    currentConversationId,
    conversationTitle: session.conversationTitle,
    onBack,
  });

  return (
    <ChatHeaderView
      displayedModel={displayedModel}
      currentAccount={session.currentAccount}
      setCurrentAccount={session.setCurrentAccount}
      messages={messages}
      conversationTitle={isSubAgent ? workflowAgent.name : session.conversationTitle}
      agentBadge={
        workflowAgent
          ? { label: workflowAgent.type, color: AGENT_TYPE_COLORS[workflowAgent.type] }
          : undefined
      }
      currentConversationId={currentConversationId}
      currentTaskName={currentTaskName}
      promptLengthMode={promptLengthMode}
      systemPromptMode={systemPromptMode}
      contextUsage={contextUsage}
      chatTokens={chatStats.tokens}
      chatRequests={chatStats.requests}
      isSearchOpen={ui.isSearchOpen}
      setIsSearchOpen={ui.setIsSearchOpen}
      searchQuery={ui.searchQuery}
      setSearchQuery={ui.setSearchQuery}
      onCopyAsMarkdown={handleCopyAsMarkdown}
      onCopyAsJson={handleCopyAsJson}
      onDeleteConversation={handleDeleteConversation}
      onExportAsJson={handleExportAsJson}
    />
  );
};

export default ChatHeader;
