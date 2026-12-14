import { useEffect, useMemo, useState } from 'react';
import { Search, Plug } from 'lucide-react';
import { Drawer } from '@/shared/components/ui/Drawer';
import {
  listInstalledMcp,
  type InstalledMcp,
} from '@/features/marketplace/marketplace.exports';

export interface PickedMcp {
  slug: string;
  name: string;
}

interface MCPPickerDrawerProps {
  isOpen: boolean;
  /** Slug các MCP server đang được gắn vào input. */
  selectedSlugs: string[];
  onClose: () => void;
  onConfirm: (servers: PickedMcp[]) => void;
}

const MCP_COLOR = '#34d399';

const ellipsis: React.CSSProperties = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const textButtonStyle: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: '9px',
  backgroundColor: 'rgba(128,128,128,0.08)',
  border: 'none',
  color: 'var(--secondary-text)',
  fontSize: '12px',
  fontWeight: 500,
  cursor: 'pointer',
};

const emptyStyle: React.CSSProperties = {
  padding: '24px 0',
  textAlign: 'center',
  fontSize: '12px',
  color: 'var(--secondary-text)',
  opacity: 0.7,
};

/**
 * Drawer chọn MCP server đã cài để gắn vào input. Slide từ dưới lên, cao 75%,
 * chọn nhiều server bằng checkbox (giống SkillPickerDrawer, không gom group).
 */
export default function MCPPickerDrawer({
  isOpen,
  selectedSlugs,
  onClose,
  onConfirm,
}: MCPPickerDrawerProps) {
  const [servers, setServers] = useState<InstalledMcp[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [checked, setChecked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setQuery('');
    setChecked(new Set(selectedSlugs));
    setLoading(true);
    listInstalledMcp()
      .then((list) => {
        if (cancelled) return;
        setServers(list.filter((m) => !!m.slug));
      })
      .catch(() => {
        if (!cancelled) setServers([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return servers;
    return servers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.publisherName ?? '').toLowerCase().includes(q) ||
        (m.shortDescription ?? '').toLowerCase().includes(q),
    );
  }, [servers, query]);

  const toggle = (slug: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  const confirm = () => {
    onConfirm(
      servers
        .filter((m) => checked.has(m.slug))
        .map((m) => ({ slug: m.slug, name: m.name })),
    );
    onClose();
  };

  return (
    <>
      <Drawer
        portal
        open={isOpen}
        onClose={onClose}
        zIndex={10000}
        height='75%'
        title='Select MCP Servers'
        description='Choose installed MCP servers for the agent to use'
      >
        <div style={{ padding: '10px 16px', flexShrink: 0 }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--secondary-text)',
                pointerEvents: 'none',
              }}
            />
            <input
              type='text'
              autoFocus
              placeholder='Search MCP servers...'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                width: '100%',
                height: '34px',
                fontSize: '13px',
                padding: '8px 12px 8px 32px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: 'var(--input-bg)',
                color: 'var(--primary-text)',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px 10px' }}>
          {loading ? (
            <div style={emptyStyle}>Loading MCP servers...</div>
          ) : filtered.length === 0 ? (
            <div style={emptyStyle}>
              {servers.length === 0
                ? 'No installed MCP servers yet'
                : 'No MCP servers found'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
              {filtered.map((m) => {
                const on = checked.has(m.slug);
                return (
                  <div
                    key={m.slug}
                    className='mcp-pick-row'
                    onClick={() => toggle(m.slug)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '7px 8px',
                      borderRadius: '2px 6px 6px 2px',
                      borderLeft: `3px solid ${on ? MCP_COLOR : 'transparent'}`,
                      backgroundColor: on
                        ? `color-mix(in srgb, ${MCP_COLOR} 10%, transparent)`
                        : undefined,
                      cursor: 'pointer',
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '7px',
                        backgroundColor: `color-mix(in srgb, ${MCP_COLOR} 16%, transparent)`,
                        color: MCP_COLOR,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        overflow: 'hidden',
                      }}
                    >
                      {m.avatarUrl ? (
                        <img
                          src={m.avatarUrl}
                          alt=''
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <Plug size={13} />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '12.5px',
                          color: 'var(--primary-text)',
                          ...ellipsis,
                        }}
                      >
                        {m.name}
                      </div>
                      {m.shortDescription && (
                        <div
                          style={{
                            fontSize: '11px',
                            color: 'var(--secondary-text)',
                            opacity: 0.75,
                            ...ellipsis,
                          }}
                        >
                          {m.shortDescription}
                        </div>
                      )}
                    </div>
                    {m.publisherName && (
                      <span
                        style={{
                          fontSize: '11px',
                          color: 'var(--secondary-text)',
                          opacity: 0.65,
                          flexShrink: 0,
                          maxWidth: '35%',
                          ...ellipsis,
                        }}
                      >
                        {m.publisherName}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
            padding: '12px 16px',
            borderTop: '1px solid var(--border-color)',
            flexShrink: 0,
          }}
        >
          <button type='button' onClick={onClose} style={textButtonStyle}>
            Cancel
          </button>
          <button
            type='button'
            onClick={confirm}
            style={{
              ...textButtonStyle,
              backgroundColor:
                'color-mix(in srgb, var(--vscode-button-background) 18%, transparent)',
              color: 'var(--vscode-button-background)',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Plug size={13} />
            Apply{checked.size > 0 ? ` (${checked.size})` : ''}
          </button>
        </div>
      </Drawer>

      <style>{`
        .mcp-pick-row:hover { background-color: var(--hover-bg); }
      `}</style>
    </>
  );
}