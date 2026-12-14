/**
 * ------------------------------------------------------------------
 * Custom MCP
 * ------------------------------------------------------------------
 * Badge chuyển nguồn (Community / Custom) và UI quản lý MCP tùy chỉnh:
 * tạo mới, upload (import) từ file JSON, export, xóa.
 * ------------------------------------------------------------------
 */

import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { listItem } from '@/shared/motion/motion.presets';
import {
  ChevronDown,
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { installMcp, uninstallMcp } from '../services/mcp_install.service';
import type { InstalledMcp } from '../types/mcp.types';
import { CustomDrawer, CustomEmpty } from './shared/CustomUi';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from '@/shared/components/ui/Dropdown';

const ACCENT = 'var(--zs-accent, #34d399)';
const ACCENT_SOFT =
  'color-mix(in srgb, var(--zs-accent, #34d399) 16%, transparent)';
const ICON_MAX_BYTES = 10 * 1024;

export const CUSTOM_PREFIX = 'custom-';

export type McpSource = 'community' | 'custom';
type ConnType = 'url' | 'tunnel';
type AuthMode = 'oauth' | 'none' | 'oauth-or-none';

const AUTH_OPTIONS: Array<{ id: AuthMode; label: string }> = [
  { id: 'oauth', label: 'OAuth' },
  { id: 'none', label: 'No auth' },
  { id: 'oauth-or-none', label: 'OAuth or no auth' },
];

interface KV {
  id: number;
  key: string;
  value: string;
}

interface ToolDraft {
  id: number;
  name: string;
  description: string;
}

function isMcpUrl(v: string): boolean {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function exportMcp(m: InstalledMcp) {
  const blob = new Blob([JSON.stringify(m, null, 2)], {
    type: 'application/json',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${m.name.replace(/[^\w-]+/g, '_')}.mcp.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  height: '34px',
  padding: '0 12px',
  fontSize: '13px',
  color: 'var(--primary-text)',
  backgroundColor: 'var(--input-bg)',
  border: 'none',
  borderRadius: '8px',
  outline: 'none',
};

const softButton = (active: boolean): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  padding: '6px 12px',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  fontSize: '12px',
  fontWeight: 600,
  backgroundColor: active ? ACCENT_SOFT : 'var(--input-bg)',
  color: active ? ACCENT : 'var(--secondary-text)',
});

const iconBtn: React.CSSProperties = {
  width: '28px',
  height: '28px',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  backgroundColor: 'var(--input-bg)',
  color: 'var(--secondary-text)',
};

function Field({
  label,
  optional,
  children,
}: {
  label: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label
        style={{
          fontSize: '12px',
          fontWeight: 500,
          color: 'var(--secondary-text)',
        }}
      >
        {label}
        {optional && <span style={{ opacity: 0.6 }}> (optional)</span>}
      </label>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role='tablist'
      style={{
        display: 'inline-flex',
        borderRadius: '8px',
        overflow: 'hidden',
        backgroundColor: 'rgba(128,128,128,.1)',
        flexShrink: 0,
      }}
    >
      {options.map((o) => {
        const active = value === o.id;
        return (
          <button
            key={o.id}
            type='button'
            role='tab'
            aria-selected={active}
            onClick={() => onChange(o.id)}
            style={{
              position: 'relative',
              minWidth: '60px',
              padding: '4px 10px',
              border: 'none',
              borderRadius: 0,
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 600,
              backgroundColor: 'transparent',
              color: active ? ACCENT : 'var(--secondary-text)',
              transition: 'color .15s ease',
            }}
          >
            {active && (
              <motion.span
                layoutId='mcp-conn-pill'
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 'inherit',
                  backgroundColor: ACCENT_SOFT,
                }}
              />
            )}
            <span style={{ position: 'relative', zIndex: 1 }}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function SourceBadges({
  value,
  onChange,
}: {
  value: McpSource;
  onChange: (v: McpSource) => void;
}) {
  const items: Array<{ id: McpSource; label: string }> = [
    { id: 'community', label: 'Community' },
    { id: 'custom', label: 'Custom' },
  ];
  return (
    <div style={{ padding: '12px 16px 0' }}>
      <div
        role='tablist'
        style={{
          display: 'inline-flex',
          borderRadius: '8px',
          overflow: 'hidden',
          backgroundColor: 'rgba(128,128,128,.1)',
        }}
      >
        {items.map((i) => {
          const active = value === i.id;
          return (
            <button
              key={i.id}
              type='button'
              role='tab'
              aria-selected={active}
              onClick={() => onChange(i.id)}
              style={{
                minWidth: '88px',
                padding: '5px 14px',
                border: 'none',
                borderRadius: 0,
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 600,
                backgroundColor: active ? ACCENT_SOFT : 'transparent',
                color: active ? ACCENT : 'var(--secondary-text)',
                transition: 'background-color .15s ease, color .15s ease',
              }}
            >
              {i.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}


let uid = 0;
const nextId = () => ++uid;

function CreateForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [icon, setIcon] = useState('');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [conn, setConn] = useState<ConnType>('url');
  const [connValue, setConnValue] = useState('');
  const [auth, setAuth] = useState<AuthMode>('none');
  const [kvs, setKvs] = useState<KV[]>([]);
  const [tools, setTools] = useState<ToolDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const valid = isMcpUrl(connValue);
  const showError = connValue.trim() !== '' && !valid;

  const handleIcon = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > ICON_MAX_BYTES) {
      setError('Icon must be 10 KB or smaller');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setIcon(String(reader.result));
    reader.readAsDataURL(file);
  };

  const reset = () => {
    setIcon('');
    setName('');
    setDesc('');
    setConn('url');
    setConnValue('');
    setAuth('none');
    setKvs([]);
    setTools([]);
  };

  const handleCreate = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const url = connValue.trim();
      const headers =
        auth === 'none'
          ? {}
          : Object.fromEntries(
              kvs
                .filter((k) => k.key.trim() && k.value.trim())
                .map((k) => [k.key.trim(), k.value]),
            );
      const toolList = tools
        .filter((t) => t.name.trim())
        .map((t) => ({ name: t.name.trim(), description: t.description.trim() }));
      // ASSUMED: metadata tùy chỉnh (transport/auth/tools) lưu cùng serverConfig
      const mcp: InstalledMcp = {
        slug: `${CUSTOM_PREFIX}${Date.now().toString(36)}`,
        name: name.trim() || new URL(url).hostname,
        avatarUrl: icon || undefined,
        shortDescription: desc.trim() || undefined,
        serverConfig: {
          url,
          headers,
          transport: conn,
          auth,
          tools: toolList,
        },
        values: {},
        installedAt: Date.now(),
      };
      await installMcp(mcp);
      await onCreated();
      reset();
    } catch (err: any) {
      setError(err.message || 'Create failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <button
          type='button'
          title='Choose image'
          onClick={() => fileRef.current?.click()}
          style={{
            width: '40px',
            height: '40px',
            padding: 0,
            borderRadius: '10px',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: 'var(--input-bg)',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--secondary-text)',
            flexShrink: 0,
          }}
        >
          {icon ? (
            <img src={icon} alt='' style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <Plus size={16} />
          )}
        </button>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0 }}>
          <label style={{ fontSize: '12px', fontWeight: 500, color: 'var(--secondary-text)' }}>
            Icon<span style={{ opacity: 0.6 }}> (optional)</span>
          </label>
          <span style={{ fontSize: '11px', color: 'var(--secondary-text)', opacity: 0.7 }}>
            PNG only. Best results at 256 x 256 px or larger. Max file size: 10 KB
          </span>
        </div>
        {icon && (
          <button type='button' style={iconBtn} title='Remove icon' onClick={() => setIcon('')}>
            <X size={13} />
          </button>
        )}
        <input ref={fileRef} type='file' accept='image/png' hidden onChange={handleIcon} />
      </div>

      <Field label='Name'>
        <input style={inputStyle} value={name} placeholder='My MCP server' onChange={(e) => setName(e.target.value)} />
      </Field>

      <Field label='Description' optional>
        <input style={inputStyle} value={desc} placeholder='What does this server do?' onChange={(e) => setDesc(e.target.value)} />
      </Field>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <label style={{ fontSize: '12px', fontWeight: 500, color: 'var(--secondary-text)' }}>
            Connection
          </label>
          <Segmented<ConnType>
            value={conn}
            onChange={setConn}
            options={[
              { id: 'url', label: 'Server URL' },
              { id: 'tunnel', label: 'Tunnel' },
            ]}
          />
        </div>
        <input
          style={{
            ...inputStyle,
            backgroundColor: showError
              ? 'color-mix(in srgb, var(--error-color) 14%, transparent)'
              : 'var(--input-bg)',
          }}
          value={connValue}
          placeholder={conn === 'url' ? 'https://example.com/mcp' : 'https://your-tunnel.example.com/mcp'}
          onChange={(e) => setConnValue(e.target.value)}
        />
        {showError && (
          <span style={{ fontSize: '11px', color: 'var(--error-color)' }}>
            Only http(s) MCP URLs are accepted
          </span>
        )}
      </div>

      <Field label='Authentication'>
        <Dropdown align='start' side='bottom' minWidth='trigger'>
          <DropdownTrigger asChild>
            <button
              type='button'
              style={{
                ...inputStyle,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span>{AUTH_OPTIONS.find((o) => o.id === auth)?.label}</span>
              <ChevronDown size={14} style={{ color: 'var(--secondary-text)' }} />
            </button>
          </DropdownTrigger>
          <DropdownContent>
            {AUTH_OPTIONS.map((o) => (
              <DropdownItem key={o.id} onClick={() => setAuth(o.id)}>
                {o.label}
              </DropdownItem>
            ))}
          </DropdownContent>
        </Dropdown>
      </Field>

      {auth !== 'none' && (
        <Field label='Auth fields'>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {kvs.map((kv) => (
              <div key={kv.id} style={{ display: 'flex', gap: '6px' }}>
                <input
                  style={inputStyle}
                  placeholder='field_name'
                  value={kv.key}
                  onChange={(e) => setKvs((l) => l.map((x) => (x.id === kv.id ? { ...x, key: e.target.value } : x)))}
                />
                <input
                  style={inputStyle}
                  type='password'
                  placeholder='value'
                  value={kv.value}
                  onChange={(e) => setKvs((l) => l.map((x) => (x.id === kv.id ? { ...x, value: e.target.value } : x)))}
                />
                <button type='button' style={iconBtn} onClick={() => setKvs((l) => l.filter((x) => x.id !== kv.id))}>
                  <X size={13} />
                </button>
              </div>
            ))}
            <div>
              <button type='button' style={softButton(false)} onClick={() => setKvs((l) => [...l, { id: nextId(), key: '', value: '' }])}>
                <Plus size={13} />
                Add field
              </button>
            </div>
          </div>
        </Field>
      )}

      {tools.length > 0 && (
      <Field label='Tools' optional>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {tools.map((t) => (
            <div key={t.id} style={{ display: 'flex', gap: '6px' }}>
              <input
                style={{ ...inputStyle, fontFamily: 'var(--vscode-editor-font-family, monospace)' }}
                placeholder='tool_name'
                value={t.name}
                onChange={(e) => setTools((l) => l.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)))}
              />
              <input
                style={inputStyle}
                placeholder='description'
                value={t.description}
                onChange={(e) => setTools((l) => l.map((x) => (x.id === t.id ? { ...x, description: e.target.value } : x)))}
              />
              <button type='button' style={iconBtn} onClick={() => setTools((l) => l.filter((x) => x.id !== t.id))}>
                <X size={13} />
              </button>
            </div>
          ))}
          <div>
            <button type='button' style={softButton(false)} onClick={() => setTools((l) => [...l, { id: nextId(), name: '', description: '' }])}>
              <Plus size={13} />
              Add tool
            </button>
          </div>
        </div>
      </Field>
      )}

      {error && <div style={{ fontSize: '12px', color: 'var(--error-color)' }}>{error}</div>}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type='button'
          disabled={!valid || busy}
          onClick={handleCreate}
          style={{
            ...softButton(false),
            opacity: !valid || busy ? 0.45 : 1,
            cursor: !valid || busy ? 'not-allowed' : 'pointer',
          }}
        >
          <Plus size={13} />
          Create
        </button>
      </div>
    </div>
  );
}

function UploadForm({ onUploaded }: { onUploaded: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const data = JSON.parse(await file.text()) as Partial<InstalledMcp>;
      const url = data.serverConfig?.url;
      if (!data.name || typeof url !== 'string' || !isMcpUrl(url)) {
        throw new Error('Invalid file: name and a valid serverConfig.url are required');
      }
      await installMcp({
        slug: `${CUSTOM_PREFIX}${Date.now().toString(36)}`,
        name: data.name,
        avatarUrl: data.avatarUrl,
        shortDescription: data.shortDescription,
        serverConfig: data.serverConfig as InstalledMcp['serverConfig'],
        values: data.values ?? {},
        installedAt: Date.now(),
      });
      await onUploaded();
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <span style={{ fontSize: '12px', color: 'var(--secondary-text)' }}>
        Import a custom MCP server from a JSON file exported from here.
      </span>
      <div>
        <button type='button' style={softButton(true)} onClick={() => fileRef.current?.click()}>
          <Upload size={13} />
          Choose JSON file
        </button>
        <input ref={fileRef} type='file' accept='application/json,.json' hidden onChange={handleFile} />
      </div>
      {error && <div style={{ fontSize: '12px', color: 'var(--error-color)' }}>{error}</div>}
    </div>
  );
}

export function CustomMcp({
  items,
  onChanged,
}: {
  items: InstalledMcp[];
  onChanged: () => Promise<void>;
}) {
  const [view, setView] = useState<'list' | 'create' | 'upload'>('list');

  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visible = items.filter(
    (m) =>
      !q ||
      m.name.toLowerCase().includes(q) ||
      String(m.serverConfig.url ?? '').toLowerCase().includes(q),
  );

  const done = async () => {
    await onChanged();
    setView('list');
  };

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', position: 'relative' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            type='text'
            placeholder='Search custom MCP servers...'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ ...inputStyle, padding: '8px 12px 8px 32px' }}
          />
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
        </div>
        <Dropdown align='end' side='bottom' minWidth='200px'>
          <DropdownTrigger asChild>
            <button
              type='button'
              title='Add custom MCP'
              style={{
                ...softButton(false),
                width: '34px',
                height: '34px',
                padding: 0,
                flexShrink: 0,
              }}
            >
              <Plus size={16} />
            </button>
          </DropdownTrigger>
          <DropdownContent>
            <DropdownItem icon={<Plus size={13} />} onClick={() => setView('create')}>
              Create MCP
            </DropdownItem>
            <DropdownItem icon={<Upload size={13} />} onClick={() => setView('upload')}>
              Upload MCP archive
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>

      {view === 'create' && (
        <CustomDrawer title='Create MCP' description='Register a new MCP server' onClose={() => setView('list')}>
          <CreateForm onCreated={done} />
        </CustomDrawer>
      )}
      {view === 'upload' && (
        <CustomDrawer title='Upload MCP archive' description='Install an MCP server from an archive file' onClose={() => setView('list')}>
          <UploadForm onUploaded={done} />
        </CustomDrawer>
      )}

      {visible.length === 0 && (
        <CustomEmpty
          title={items.length === 0 ? 'No custom MCP servers yet' : 'No results'}
          hint={items.length === 0 ? 'Create a server or upload an exported one.' : undefined}
        />
      )}
      {visible.map((m, i) => (
        <motion.div
          key={m.slug}
          {...listItem(i)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: 'var(--tertiary-bg)',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: 'var(--input-bg)',
              overflow: 'hidden',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              color: 'var(--secondary-text)',
            }}
          >
            {m.avatarUrl ? (
              <img src={m.avatarUrl} alt='' style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (m.name[0] ?? '?').toUpperCase()
            )}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--primary-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {m.name}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--secondary-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {String(m.serverConfig.url ?? '')}
            </div>
          </div>
          <button type='button' style={iconBtn} title='Export' onClick={() => exportMcp(m)}>
            <Download size={14} />
          </button>
          <button
            type='button'
            style={iconBtn}
            title='Delete'
            onClick={async () => {
              await uninstallMcp(m.slug);
              await onChanged();
            }}
          >
            <Trash2 size={14} />
          </button>
        </motion.div>
      ))}
    </div>
  );
}