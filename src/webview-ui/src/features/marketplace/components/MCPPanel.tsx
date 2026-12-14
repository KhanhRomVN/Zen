/**
 * ------------------------------------------------------------------
 * MCP Panel
 * ------------------------------------------------------------------
 * Danh sách MCP server từ mcp.directory (search, card), view chi tiết
 * (form nhập giá trị cấu hình + install/uninstall giống Skill, tools) và
 * view quản lý MCP đã cài.
 * ------------------------------------------------------------------
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { motion } from 'motion/react';
import { FADE_UP, listItem } from '@/shared/motion/motion.presets';
import {
  Archive,
  ArrowLeft,
  BadgeCheck,
  ChevronDown,
  ExternalLink,
  Plus,
  Search,
  Star,
  Trash2,
  Wrench,
} from 'lucide-react';
import { fetchMcpList, fetchMcpDetail } from '../services/mcp.service';
import {
  installMcp,
  listInstalledMcp,
  uninstallMcp,
} from '../services/mcp_install.service';
import type {
  InstalledMcp,
  McpServerConfig,
  McpServerDetail,
  McpServerSummary,
} from '../types/mcp.types';
import { formatNumber } from '../utils/format_number.util';
import {
  CUSTOM_PREFIX,
  CustomMcp,
  SourceBadges,
  type McpSource,
} from './CustomMcp';
import {
  ErrorState,
  NoResultsState,
  SkeletonLine,
} from './shared/StateViews';

const ACCENT = 'var(--zs-accent, #34d399)';
const PLACEHOLDER_RE = /<[A-Za-z0-9_-]+>/g;
const PREFERRED_CLIENTS = ['claude-desktop', 'manual'];

interface ConfigField {
  token: string;
  label: string;
  secret: boolean;
}

interface ConfigTemplate {
  raw: string;
  fields: ConfigField[];
}

function openUrl(url?: string) {
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
}

function buildTemplate(server: McpServerDetail): ConfigTemplate | null {
  const rank = (slug: string) => {
    const i = PREFERRED_CLIENTS.indexOf(slug);
    return i === -1 ? PREFERRED_CLIENTS.length : i;
  };
  const configs = [...(server.installConfigs ?? [])].sort(
    (a, b) => rank(a.clientSlug) - rank(b.clientSlug),
  );
  for (const c of configs) {
    try {
      const servers = JSON.parse(c.configJson)?.mcpServers;
      if (!servers || typeof servers !== 'object') continue;
      const key = Object.keys(servers)[0];
      if (!key) continue;
      const config = servers[key] as McpServerConfig;
      const raw = JSON.stringify(config);
      const labels = new Map<string, string>();
      for (const group of [config.env, config.headers]) {
        for (const [k, v] of Object.entries(group ?? {})) {
          for (const t of String(v).match(PLACEHOLDER_RE) ?? []) {
            if (!labels.has(t)) labels.set(t, k);
          }
        }
      }
      const tokens = Array.from(new Set(raw.match(PLACEHOLDER_RE) ?? []));
      return {
        raw,
        fields: tokens.map((token) => {
          const label = labels.get(token) ?? token.slice(1, -1);
          return { token, label, secret: /token|key|secret|password/i.test(label) };
        }),
      };
    } catch {
      continue;
    }
  }
  return null;
}

function applyValues(raw: string, values: Record<string, string>): McpServerConfig {
  const filled = raw.replace(PLACEHOLDER_RE, (t) =>
    values[t] !== undefined ? JSON.stringify(values[t]).slice(1, -1) : t,
  );
  return JSON.parse(filled) as McpServerConfig;
}

function McpLogo({
  name,
  url,
  size,
}: {
  name: string;
  url?: string;
  size: number;
}) {
  const [failed, setFailed] = useState(false);
  const box: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: '8px',
    flexShrink: 0,
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };
  if (!url || failed) {
    return (
      <div
        style={{
          ...box,
          fontSize: size * 0.4,
          fontWeight: 700,
          color: ACCENT,
          backgroundColor:
            'color-mix(in srgb, var(--zs-accent, #34d399) 14%, transparent)',
        }}
      >
        {name.charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={name}
      onError={() => setFailed(true)}
      style={{ ...box, objectFit: 'cover' }}
    />
  );
}

function McpCard({
  server,
  installed,
  onClick,
}: {
  server: McpServerSummary;
  installed: boolean;
  onClick: (s: McpServerSummary) => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <motion.div {...FADE_UP} style={{ height: '100%' }}>
      <div
        onClick={() => onClick(server)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          padding: '12px 14px',
          borderRadius: '10px',
          backgroundColor: hovered ? 'var(--hover-bg)' : 'var(--input-bg)',
          cursor: 'pointer',
          transition: 'background-color 0.15s ease',
          height: '100%',
          boxSizing: 'border-box',
          position: 'relative',
        }}
      >
        {installed && (
          <span
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              padding: '2px 8px',
              borderRadius: '4px',
              fontSize: '11px',
              color: ACCENT,
              backgroundColor:
                'color-mix(in srgb, var(--zs-accent, #34d399) 14%, transparent)',
            }}
          >
            Installed
          </span>
        )}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '8px',
          }}
        >
          <McpLogo
            name={server.name}
            url={server.publisher?.avatarUrl}
            size={36}
          />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '2px',
                paddingRight: installed ? '72px' : 0,
              }}
            >
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--primary-text)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {server.name}
              </span>
              {server.classification === 'official' && (
                <BadgeCheck size={13} style={{ color: ACCENT, flexShrink: 0 }} />
              )}
            </div>
            {server.publisher?.name && (
              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--secondary-text)',
                  opacity: 0.75,
                }}
              >
                {server.publisher.name}
              </div>
            )}
          </div>
        </div>
        <p
          style={{
            fontSize: '12px',
            color: 'var(--secondary-text)',
            lineHeight: 1.5,
            margin: '0 0 10px',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical' as any,
            overflow: 'hidden',
          }}
        >
          {server.shortDescription || 'No description available'}
        </p>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '10px',
            color: 'var(--secondary-text)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Star size={12} style={{ color: '#f59e0b' }} />
            {formatNumber(server.stars ?? 0)}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Wrench size={12} style={{ color: ACCENT }} />
            {server.toolCount ?? 0} tools
          </span>
          {server.transportType?.[0] && <span>{server.transportType[0]}</span>}
        </div>
      </div>
    </motion.div>
  );
}

function McpListSkeleton() {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
        gap: '14px',
        padding: '0 16px 16px',
      }}
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            backgroundColor: 'var(--input-bg)',
          }}
        >
          <SkeletonLine width='55%' height={12} style={{ marginBottom: '6px' }} />
          <SkeletonLine width='35%' height={9} style={{ marginBottom: '10px' }} />
          <SkeletonLine width='100%' height={9} style={{ marginBottom: '5px' }} />
          <SkeletonLine width='80%' height={9} style={{ marginBottom: '12px' }} />
          <SkeletonLine width={90} height={8} />
        </div>
      ))}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: '13px',
        fontWeight: 600,
        color: 'var(--primary-text)',
        margin: '20px 0 8px',
      }}
    >
      {children}
    </div>
  );
}

function ConfigForm({
  fields,
  values,
  disabled,
  showErrors,
  onChange,
}: {
  fields: ConfigField[];
  values: Record<string, string>;
  disabled: boolean;
  showErrors: boolean;
  onChange: (token: string, value: string) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {fields.map((f) => {
        const invalid = showErrors && !values[f.token]?.trim();
        return (
          <div key={f.token} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label
              style={{
                fontSize: '12px',
                fontWeight: 500,
                color: 'var(--secondary-text)',
                fontFamily: 'var(--vscode-editor-font-family, monospace)',
              }}
            >
              {f.label}
            </label>
            <input
              type={f.secret ? 'password' : 'text'}
              value={values[f.token] ?? ''}
              disabled={disabled}
              placeholder={f.token}
              onChange={(e) => onChange(f.token, e.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                height: '34px',
                padding: '0 12px',
                fontSize: '13px',
                color: 'var(--primary-text)',
                backgroundColor: invalid
                  ? 'color-mix(in srgb, var(--error-color) 14%, transparent)'
                  : 'var(--input-bg)',
                border: 'none',
                borderRadius: '8px',
                outline: 'none',
                opacity: disabled ? 0.7 : 1,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

function McpDetail({
  server,
  installed,
  onBack,
  onInstall,
  onUninstall,
}: {
  server: McpServerDetail;
  installed?: InstalledMcp;
  onBack: () => void;
  onInstall: (server: McpServerDetail, config: McpServerConfig, values: Record<string, string>) => Promise<void>;
  onUninstall: (slug: string) => Promise<void>;
}) {
  const template = useMemo(() => buildTemplate(server), [server]);
  const [values, setValues] = useState<Record<string, string>>(
    installed?.values ?? {},
  );
  const [savedValues, setSavedValues] = useState<Record<string, string>>(
    installed?.values ?? {},
  );
  const [busy, setBusy] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  const link = server.githubUrl || server.websiteUrl;
  const dirty = JSON.stringify(values) !== JSON.stringify(savedValues);

  const persist = (next: Record<string, string>) => {
    if (!template) return Promise.resolve();
    const filled = Object.fromEntries(
      Object.entries(next).filter(([, v]) => v.trim()),
    );
    return onInstall(server, applyValues(template.raw, filled), next);
  };

  const handleChange = (token: string, value: string) => {
    setValues((prev) => ({ ...prev, [token]: value }));
  };

  const handleSave = async () => {
    if (busy || !dirty) return;
    setInstallError(null);
    setBusy(true);
    try {
      await persist(values);
      setSavedValues(values);
    } catch (err: any) {
      setInstallError(err.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = () => {
    setValues(savedValues);
    setInstallError(null);
  };

  const handleToggleInstall = async () => {
    if (busy) return;
    setInstallError(null);
    setBusy(true);
    try {
      if (installed) {
        await onUninstall(server.slug);
        setValues({});
        setSavedValues({});
        return;
      }
      if (!template) {
        setInstallError('No installable configuration found for this server');
        return;
      }
      await persist(values);
      setSavedValues(values);
    } catch (err: any) {
      setInstallError(err.message || 'Install failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '10px 16px 0', flexShrink: 0 }}>
        <button
          type='button'
          onClick={onBack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 8px',
            marginLeft: '-8px',
            border: 'none',
            borderRadius: '6px',
            background: 'transparent',
            color: 'var(--secondary-text)',
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          <ArrowLeft size={14} />
          Back to MCP servers
        </button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 20px 24px' }}>
        <div style={{ position: 'relative', display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ position: 'absolute', top: 0, right: 0, display: 'flex', gap: '6px' }}>
            <button
              type='button'
              onClick={handleToggleInstall}
              disabled={busy}
              title={installed ? 'Uninstall MCP server' : 'Install MCP server'}
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                border: 'none',
                cursor: busy ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: installed
                  ? 'color-mix(in srgb, var(--vscode-errorForeground, #ef4444) 15%, transparent)'
                  : 'color-mix(in srgb, var(--vscode-button-background) 18%, transparent)',
                color: installed
                  ? 'var(--vscode-errorForeground, #ef4444)'
                  : 'var(--vscode-button-background)',
                transition: 'all 0.15s ease',
              }}
            >
              {installed ? <Trash2 size={14} /> : <Plus size={14} />}
            </button>
            {link && (
              <button
                type='button'
                onClick={() => openUrl(link)}
                title='Open repository'
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: 'var(--input-bg)',
                  color: 'var(--secondary-text)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ExternalLink size={14} />
              </button>
            )}
          </div>
          <McpLogo
            name={server.name}
            url={server.publisher?.avatarUrl}
            size={48}
          />
          <div style={{ minWidth: 0, paddingRight: '76px' }}>
            <h3
              style={{
                fontSize: '18px',
                fontWeight: 700,
                color: 'var(--primary-text)',
                margin: '0 0 6px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              {server.name}
              {server.classification === 'official' && (
                <BadgeCheck size={16} style={{ color: ACCENT }} />
              )}
            </h3>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                fontSize: '12px',
                color: 'var(--secondary-text)',
              }}
            >
              {server.publisher?.name && <span>by {server.publisher.name}</span>}
              {server.transportType?.[0] && <span>{server.transportType[0]}</span>}
              {server.categories?.map((c) => (
                <span
                  key={c}
                  style={{
                    padding: '1px 8px',
                    borderRadius: '4px',
                    color: ACCENT,
                    backgroundColor:
                      'color-mix(in srgb, var(--zs-accent, #34d399) 14%, transparent)',
                  }}
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>

        {installed && template && template.fields.length > 0 && (
          <div
            style={{
              marginTop: '16px',
              padding: '12px 14px',
              borderRadius: '10px',
              outline:
                '1px dashed color-mix(in srgb, var(--secondary-text) 45%, transparent)',
              outlineOffset: '-1px',
            }}
          >
            <ConfigForm
              fields={template.fields}
              values={values}
              disabled={busy}
              showErrors={false}
              onChange={handleChange}
            />
            {dirty && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button
                  type='button'
                  onClick={handleCancel}
                  disabled={busy}
                  style={{
                    padding: '5px 14px',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 600,
                    backgroundColor: 'var(--input-bg)',
                    color: 'var(--secondary-text)',
                  }}
                >
                  Cancel
                </button>
                <button
                  type='button'
                  onClick={handleSave}
                  disabled={busy}
                  style={{
                    padding: '5px 14px',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: busy ? 'wait' : 'pointer',
                    fontSize: '12px',
                    fontWeight: 600,
                    backgroundColor:
                      'color-mix(in srgb, var(--zs-accent, #34d399) 18%, transparent)',
                    color: ACCENT,
                  }}
                >
                  Save
                </button>
              </div>
            )}
          </div>
        )}
        {installError && (
          <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--error-color)' }}>
            {installError}
          </div>
        )}

        <SectionTitle>Description</SectionTitle>
        <p
          style={{
            margin: 0,
            fontSize: '13px',
            lineHeight: 1.6,
            color: 'var(--secondary-text)',
          }}
        >
          {server.description || server.shortDescription}
        </p>


        {server.tools && server.tools.length > 0 && (
          <>
            <button
              type='button'
              onClick={() => setToolsOpen((v) => !v)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                margin: '20px 0 8px',
                padding: 0,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--primary-text)',
              }}
            >
              Tools ({server.tools.length})
              <ChevronDown
                size={14}
                style={{
                  transform: toolsOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.15s ease',
                }}
              />
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(toolsOpen ? server.tools : server.tools.slice(0, 3)).map((t) => (
                <div
                  key={t.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--input-bg)',
                  }}
                >
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      color: 'var(--primary-text)',
                      fontFamily: 'var(--vscode-editor-font-family, monospace)',
                    }}
                  >
                    {t.name}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--secondary-text)',
                      marginTop: '2px',
                      lineHeight: 1.45,
                    }}
                  >
                    {t.description}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function InstalledList({
  items,
  onOpen,
  onUninstall,
}: {
  items: InstalledMcp[];
  onOpen: (slug: string) => void;
  onUninstall: (slug: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: '8px',
          color: 'var(--secondary-text)',
          fontSize: '13px',
          textAlign: 'center',
          padding: '32px 16px',
        }}
      >
        <Archive size={32} style={{ opacity: 0.3 }} />
        <span>No MCP servers installed yet</span>
        <span style={{ fontSize: '11px', opacity: 0.6 }}>
          Install a server from Browse to see it here.
        </span>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 16px 16px' }}>
      {items.map((m) => (
        <div
          key={m.slug}
          onClick={() => onOpen(m.slug)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: 'var(--input-bg)',
            cursor: 'pointer',
          }}
        >
          <McpLogo name={m.name} url={m.avatarUrl} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--primary-text)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {m.name}
            </div>
            {m.publisherName && (
              <div style={{ fontSize: '11px', color: 'var(--secondary-text)', opacity: 0.75 }}>
                {m.publisherName}
              </div>
            )}
          </div>
          <button
            type='button'
            title='Uninstall MCP server'
            onClick={(e) => {
              e.stopPropagation();
              onUninstall(m.slug);
            }}
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor:
                'color-mix(in srgb, var(--vscode-errorForeground, #ef4444) 15%, transparent)',
              color: 'var(--vscode-errorForeground, #ef4444)',
            }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

const iconButtonStyle: React.CSSProperties = {
  width: '34px',
  height: '34px',
  boxSizing: 'border-box',
  borderRadius: '8px',
  border: 'none',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

export function MCPPanel() {
  const [query, setQuery] = useState('');
  const [servers, setServers] = useState<McpServerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [showInstalled, setShowInstalled] = useState(false);
  const [source, setSource] = useState<McpSource>('community');
  const [installedList, setInstalledList] = useState<InstalledMcp[]>([]);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [detail, setDetail] = useState<McpServerDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  const installedMap = useMemo(
    () => new Map(installedList.map((m) => [m.slug, m])),
    [installedList],
  );

  const reloadInstalled = useCallback(async () => {
    try {
      setInstalledList(await listInstalledMcp());
    } catch (err: any) {
      console.error('[MCPPanel] load installed error:', err.message);
    }
  }, []);

  useEffect(() => {
    reloadInstalled();
  }, [reloadInstalled]);

  useEffect(() => {
    let cancelled = false;
    const q = query.trim();
    const timer = setTimeout(
      async () => {
        setLoading(true);
        setError(null);
        try {
          const res = await fetchMcpList(q);
          if (!cancelled) setServers(res.servers);
        } catch (err: any) {
          if (!cancelled) setError(err.message || 'Failed to load MCP servers');
        } finally {
          if (!cancelled) setLoading(false);
        }
      },
      q ? 400 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, reloadKey]);

  useEffect(() => {
    if (!selectedSlug) return;
    let cancelled = false;
    setDetail(null);
    setDetailError(null);
    fetchMcpDetail(selectedSlug)
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch((err: any) => {
        if (!cancelled) setDetailError(err.message || 'Failed to load MCP detail');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSlug, reloadKey]);

  const handleBack = () => {
    setSelectedSlug(null);
    setDetail(null);
    setDetailError(null);
  };

  const handleInstall = async (
    server: McpServerDetail,
    serverConfig: McpServerConfig,
    values: Record<string, string>,
  ) => {
    await installMcp({
      slug: server.slug,
      name: server.name,
      publisherName: server.publisher?.name,
      avatarUrl: server.publisher?.avatarUrl,
      shortDescription: server.shortDescription,
      serverConfig,
      values,
      installedAt: Date.now(),
    });
    await reloadInstalled();
  };

  const handleUninstall = async (slug: string) => {
    await uninstallMcp(slug);
    await reloadInstalled();
  };

  if (source === 'custom' && !selectedSlug) {
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <SourceBadges value={source} onChange={setSource} />
        <CustomMcp
          items={installedList.filter((m) => m.slug.startsWith(CUSTOM_PREFIX))}
          onChanged={reloadInstalled}
        />
      </div>
    );
  }

  if (selectedSlug) {
    if (detailError) {
      return (
        <ErrorState
          message={detailError}
          onRetry={handleBack}
          retryLabel='Back to MCP servers'
        />
      );
    }
    if (!detail) {
      return (
        <div style={{ padding: '16px 20px' }}>
          <SkeletonLine width='40%' height={10} style={{ marginBottom: '16px' }} />
          <SkeletonLine width='60%' height={20} style={{ marginBottom: '10px' }} />
          <SkeletonLine width='100%' height={9} style={{ marginBottom: '5px' }} />
          <SkeletonLine width='85%' height={9} />
        </div>
      );
    }
    return (
      <McpDetail
        key={detail.slug}
        server={detail}
        installed={installedMap.get(detail.slug)}
        onBack={handleBack}
        onInstall={handleInstall}
        onUninstall={handleUninstall}
      />
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <SourceBadges value={source} onChange={setSource} />
      <div style={{ padding: '12px 16px', flexShrink: 0, display: 'flex', gap: '8px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            type='text'
            placeholder='Search MCP servers...'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px 8px 32px',
              fontSize: '13px',
              backgroundColor: 'var(--input-bg)',
              border: 'none',
              borderRadius: '8px',
              color: 'var(--primary-text)',
              outline: 'none',
              boxSizing: 'border-box',
              height: '34px',
            }}
          />
          <Search
            style={{
              width: '14px',
              height: '14px',
              position: 'absolute',
              left: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--secondary-text)',
              pointerEvents: 'none',
            }}
          />
        </div>
        <button
          type='button'
          onClick={() => setShowInstalled((v) => !v)}
          title={showInstalled ? 'Back to browse' : 'Manage installed MCP servers'}
          style={{
            ...iconButtonStyle,
            backgroundColor: showInstalled
              ? 'color-mix(in srgb, var(--zs-accent, #34d399) 18%, transparent)'
              : 'var(--input-bg)',
            color: showInstalled ? ACCENT : 'var(--secondary-text)',
          }}
        >
          <Archive size={16} />
        </button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {showInstalled && (
          <InstalledList
            items={installedList}
            onOpen={setSelectedSlug}
            onUninstall={handleUninstall}
          />
        )}
        {!showInstalled && loading && <McpListSkeleton />}
        {!showInstalled && !loading && error && (
          <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        )}
        {!showInstalled && !loading && !error && servers.length === 0 && (
          <NoResultsState query={query.trim()} />
        )}
        {!showInstalled && !loading && !error && servers.length > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: '14px',
              padding: '0 16px 16px',
            }}
          >
            {servers.map((s, i) => (
              <motion.div key={s.id} {...listItem(i)}>
                <McpCard
                  server={s}
                  installed={installedMap.has(s.slug)}
                  onClick={(x) => setSelectedSlug(x.slug)}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}