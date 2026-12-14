/**
 * ------------------------------------------------------------------
 * ChromeSettings
 * ------------------------------------------------------------------
 * Tab Chrome: danh sách source chứa profile. Thêm source bằng ô nhập path,
 * path được validate (tuyệt đối, chưa trùng, tồn tại, có subpath hợp lệ)
 * trước khi nút Add được bật. Chuột phải vào source để mở thư mục hoặc xóa.
 * ------------------------------------------------------------------
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { extensionService } from '@/shared/platform/extension.service';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from '@/shared/components/ui/Dropdown';
import { getChromeProfileDirs } from '@/features/account/account.exports';
import type { ChromeProfileDir } from '@/features/account/account.exports';
import { listChromiumProfiles } from '@/features/account/services/chromium-profile.service';
import type { ChromiumProfileEntry } from '@/features/account/services/chromium-profile.service';
import { Chevron } from './shared/settings_components';

// ASSUMED: danh sách source tự thêm lưu ở localStorage của webview; backend chỉ giữ source đang chọn.
const STORAGE_KEY = 'zen_chromium_sources';
const MAX_PREVIEW_PROFILES = 4;
const ABSOLUTE_PATH_RE = /^([a-zA-Z]:[\\/]|\/|~)/;

const CHROME_CSS = `
.zc-wrap{display:flex;flex-direction:column;gap:24px}
.zc-title{font-size:13px;font-weight:600;color:var(--vscode-foreground)}
.zc-desc{font-size:12px;color:var(--vscode-descriptionForeground);line-height:1.45}
.zc-list{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.zc-card{display:flex;flex-direction:column;gap:10px;padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--vscode-foreground) 6%,transparent);transition:background .15s ease}
.zc-card:hover{background:color-mix(in srgb,var(--vscode-foreground) 9%,transparent)}
.zc-head{display:flex;align-items:center;gap:10px}
.zc-info{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
.zc-name{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--vscode-foreground)}
.zc-path{font-family:var(--vscode-editor-font-family,monospace);font-size:11px;color:var(--vscode-descriptionForeground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zc-badge{font-size:10px;font-weight:500;padding:1px 6px;border-radius:3px;color:var(--vscode-textLink-foreground);background:color-mix(in srgb,var(--vscode-textLink-foreground) 16%,transparent)}
.zc-count{flex-shrink:0;font-size:12px;color:var(--vscode-descriptionForeground)}
.zc-preview,.zc-preview:hover{background:transparent;outline:1px dashed color-mix(in srgb,var(--vscode-foreground) 30%,transparent);outline-offset:-1px}
.zc-card:not(.zc-preview) .zc-head{cursor:pointer;user-select:none}
.zc-body{padding-top:10px;border-top:1px solid color-mix(in srgb,var(--vscode-foreground) 12%,transparent)}
.zc-profiles{display:flex;flex-wrap:wrap;gap:5px}
.zc-tail{display:inline-flex;gap:5px;min-width:0;max-width:100%}
.zc-chip{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%;height:20px;padding:0 8px 0 0;border-radius:4px;overflow:hidden;font-size:11px;color:var(--vscode-foreground);background:color-mix(in srgb,var(--vscode-foreground) 8%,transparent)}
.zc-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zc-chip-more{flex-shrink:0;padding:0 8px;color:var(--vscode-descriptionForeground)}
.zc-avatar{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:20px;height:20px;border-radius:4px 0 0 4px;overflow:hidden;font-size:10px;font-weight:600;color:var(--vscode-badge-foreground);background:var(--vscode-badge-background)}
.zc-avatar img{width:100%;height:100%;object-fit:cover}
.zc-note{font-size:12px;color:var(--vscode-descriptionForeground)}
.zc-note.error{color:var(--vscode-errorForeground)}
.zc-note.ok{color:var(--vscode-testing-iconPassed,var(--vscode-foreground))}

.zc-form{display:flex;flex-direction:column;gap:8px}
.zc-row{display:flex;gap:8px}
.zc-field{display:flex;flex-direction:column;gap:4px}
.zc-field label{font-size:12px;color:var(--vscode-descriptionForeground)}
.zc-input{flex:1;min-width:0;box-sizing:border-box;width:100%;height:32px;padding:0 12px;font-size:13px;font-family:var(--vscode-editor-font-family,monospace);color:var(--vscode-foreground);background:color-mix(in srgb,var(--vscode-foreground) 8%,transparent);border:none;border-radius:8px;outline:none;transition:background .15s ease}
.zc-input:hover,.zc-input:focus{background:color-mix(in srgb,var(--vscode-foreground) 12%,transparent)}
.zc-input.invalid{background:color-mix(in srgb,var(--vscode-errorForeground) 14%,transparent)}
.zc-input::placeholder{color:var(--vscode-input-placeholderForeground)}
.zc-select{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;text-align:left}
.zc-btn{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;height:32px;padding:0 16px;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:500;color:var(--vscode-foreground);background:color-mix(in srgb,var(--vscode-button-background) 28%,transparent);outline:1px dashed color-mix(in srgb,var(--vscode-button-background) 70%,transparent);outline-offset:-1px;transition:background .15s ease,opacity .15s ease}
.zc-btn:hover:not(:disabled){background:color-mix(in srgb,var(--vscode-button-background) 42%,transparent)}
.zc-btn:disabled{opacity:.4;cursor:not-allowed}
`;

type Validation =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'invalid'; message: string }
  | { status: 'valid'; subpaths: string[] };

type SourceProfiles =
  { status: 'loading' } | { status: 'error' } | { status: 'done'; entries: ChromiumProfileEntry[] };

interface SourceRow {
  path: string;
  label: string;
  builtin: boolean;
}

const loadSources = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((p) => typeof p === 'string' && p) : [];
  } catch {
    return [];
  }
};

const saveSources = (list: string[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
};

const baseName = (p: string) =>
  p
    .replace(/[\\/]+$/, '')
    .split(/[\\/]/)
    .pop() || p;

const Avatar: React.FC<{ entry: ChromiumProfileEntry }> = ({ entry }) => {
  const [failed, setFailed] = useState(false);
  const name = entry.label || entry.folder;
  return (
    <div className="zc-avatar">
      {entry.avatar && !failed ? (
        <img src={entry.avatar} alt="" draggable={false} onError={() => setFailed(true)} />
      ) : (
        (name[0] || '?').toUpperCase()
      )}
    </div>
  );
};

const ProfilePreview: React.FC<{ state?: SourceProfiles }> = ({ state }) => {
  if (!state || state.status === 'loading') {
    return <div className="zc-note">Scanning profiles...</div>;
  }
  if (state.status === 'error') {
    return <div className="zc-note error">Could not read this folder</div>;
  }
  if (state.entries.length === 0) {
    return <div className="zc-note">No profiles found</div>;
  }
  const shown = state.entries.slice(0, MAX_PREVIEW_PROFILES);
  const rest = state.entries.length - shown.length;
  const renderChip = (e: ChromiumProfileEntry) => (
    <div key={e.folder} className="zc-chip" title={e.folder}>
      <Avatar entry={e} />
      <span>{e.label || e.folder}</span>
    </div>
  );
  if (rest <= 0) {
    return <div className="zc-profiles">{shown.map(renderChip)}</div>;
  }
  return (
    <div className="zc-profiles">
      {shown.slice(0, -1).map(renderChip)}
      <div className="zc-tail">
        {renderChip(shown[shown.length - 1])}
        <div className="zc-chip zc-chip-more">+{rest} more</div>
      </div>
    </div>
  );
};

const SourceCardBody: React.FC<{
  row: SourceRow;
  state?: SourceProfiles;
  defaultExpanded?: boolean;
}> = ({ row, state, defaultExpanded = false }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const count = state?.status === 'done' ? state.entries.length : null;
  return (
    <>
      <div className="zc-head" onClick={() => setExpanded((v) => !v)}>
        <div className="zc-info">
          <div className="zc-name">
            {row.label}
            {row.builtin && <span className="zc-badge">Default</span>}
          </div>
          <div className="zc-path" title={row.path}>
            {row.path}
          </div>
        </div>
        {count !== null && (
          <div className="zc-count">
            {count} {count === 1 ? 'profile' : 'profiles'}
          </div>
        )}
      </div>
      {expanded && (
        <div className="zc-body">
          <ProfilePreview state={state} />
        </div>
      )}
    </>
  );
};

const ChromeSettings: React.FC = () => {
  const { apiUrl, chromiumProfileDir, setChromiumProfileDir, setChromiumProfileSubpath } =
    useSettings();

  const [chromeDirs, setChromeDirs] = useState<ChromeProfileDir[]>([]);
  const [customSources, setCustomSources] = useState<string[]>(loadSources);
  const [newPath, setNewPath] = useState('');
  const [newSubpath, setNewSubpath] = useState('');
  const [validation, setValidation] = useState<Validation>({ status: 'idle' });
  const [profilesBySource, setProfilesBySource] = useState<Record<string, SourceProfiles>>({});

  useEffect(() => {
    getChromeProfileDirs()
      .then(setChromeDirs)
      .catch(() => setChromeDirs([]));
  }, []);

  const rows: SourceRow[] = useMemo(() => {
    const builtin: SourceRow[] = chromeDirs.map((d) => ({
      path: d.path,
      label: d.label,
      builtin: true,
    }));
    const known = new Set(builtin.map((r) => r.path));
    const custom = [...customSources];
    if (
      chromiumProfileDir &&
      !known.has(chromiumProfileDir) &&
      !custom.includes(chromiumProfileDir)
    ) {
      custom.push(chromiumProfileDir);
    }
    return [
      ...builtin,
      ...custom
        .filter((p) => !known.has(p))
        .map((p) => ({ path: p, label: baseName(p), builtin: false })),
    ];
  }, [chromeDirs, customSources, chromiumProfileDir]);

  const rowsKey = rows.map((r) => `${r.builtin ? 1 : 0}:${r.path}`).join('|');

  // Quét tuần tự (requestId của service dựa trên Date.now() nên gọi song song có thể trùng).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const row of rows) {
        if (cancelled) return;
        setProfilesBySource((p) => ({ ...p, [row.path]: { status: 'loading' } }));
        try {
          const r = await listChromiumProfiles(row.builtin ? '' : row.path);
          const entries: ChromiumProfileEntry[] =
            r.profiles.length > 0 ? r.profiles : r.folders.map((f: string) => ({ folder: f }));
          if (!cancelled) {
            setProfilesBySource((p) => ({
              ...p,
              [row.path]: { status: 'done', entries },
            }));
          }
        } catch {
          if (!cancelled) {
            setProfilesBySource((p) => ({
              ...p,
              [row.path]: { status: 'error' },
            }));
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsKey]);

  useEffect(() => {
    const path = newPath.trim();
    setNewSubpath('');
    if (!path) {
      setValidation({ status: 'idle' });
      return;
    }
    if (!ABSOLUTE_PATH_RE.test(path)) {
      setValidation({ status: 'invalid', message: 'Path must be absolute' });
      return;
    }
    if (rows.some((r) => r.path === path)) {
      setValidation({ status: 'invalid', message: 'Source already exists' });
      return;
    }
    if (!apiUrl) {
      setValidation({ status: 'invalid', message: 'Cannot connect to backend' });
      return;
    }

    let cancelled = false;
    setValidation({ status: 'checking' });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${apiUrl}/v1/config/scan-profile-dir`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profile_dir: path }),
        });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.success) {
          setValidation({
            status: 'invalid',
            message: json.message || 'Folder not found or has no profiles',
          });
          return;
        }
        const subpaths: string[] = Array.from(
          new Set<string>(((json.data?.subpaths ?? []) as string[]).filter(Boolean)),
        );
        if (subpaths.length === 1) setNewSubpath(subpaths[0]);
        setValidation({ status: 'valid', subpaths });
      } catch {
        if (!cancelled) {
          setValidation({
            status: 'invalid',
            message: 'Cannot connect to backend',
          });
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newPath, apiUrl, rowsKey]);

  const [previewState, setPreviewState] = useState<SourceProfiles>({
    status: 'loading',
  });

  useEffect(() => {
    if (validation.status !== 'valid') return;
    const path = newPath.trim();
    let cancelled = false;
    setPreviewState({ status: 'loading' });
    listChromiumProfiles(path)
      .then((r) => {
        const entries: ChromiumProfileEntry[] =
          r.profiles.length > 0 ? r.profiles : r.folders.map((f: string) => ({ folder: f }));
        if (!cancelled) setPreviewState({ status: 'done', entries });
      })
      .catch(() => {
        if (!cancelled) setPreviewState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validation]);

  const needsSubpath = validation.status === 'valid' && validation.subpaths.length > 1;
  const canAdd = validation.status === 'valid' && (!needsSubpath || newSubpath !== '');

  const addSource = () => {
    if (!canAdd) return;
    const path = newPath.trim();
    const next = [...customSources, path];
    setCustomSources(next);
    saveSources(next);
    setChromiumProfileDir(path);
    setChromiumProfileSubpath(newSubpath);
    setNewPath('');
  };

  const removeSource = (path: string) => {
    const next = customSources.filter((p) => p !== path);
    setCustomSources(next);
    saveSources(next);
    if (chromiumProfileDir === path) {
      setChromiumProfileDir('');
      setChromiumProfileSubpath('');
    }
  };

  const renderValidation = () => {
    if (validation.status === 'checking') {
      return <div className="zc-note">Checking folder...</div>;
    }
    if (validation.status === 'invalid') {
      return <div className="zc-note error">{validation.message}</div>;
    }
    if (validation.status === 'valid' && validation.subpaths.length > 1) {
      return <div className="zc-note ok">Multiple structures found — select a subpath</div>;
    }
    return null;
  };

  return (
    <div className="zc-wrap">
      <style>{CHROME_CSS}</style>

      <div>
        <div className="zc-title">Profile sources</div>
        <div className="zc-desc">Folders Zen reads browser profiles from.</div>

        <div className="zc-list">
          {rows.length === 0 && <div className="zc-desc">No source yet. Add one below.</div>}
          {rows.map((row) => {
            const state = profilesBySource[row.path];
            return (
              <Dropdown key={row.path} trigger="contextmenu">
                <DropdownTrigger asChild>
                  <div className="zc-card">
                    <SourceCardBody row={row} state={state} />
                  </div>
                </DropdownTrigger>
                <DropdownContent className="zs-dd-content">
                  <DropdownItem
                    onClick={() =>
                      extensionService.postMessage({
                        command: 'openFolder',
                        path: row.path,
                      })
                    }
                  >
                    Open in file manager
                  </DropdownItem>
                  {!row.builtin && (
                    <DropdownItem variant="error" onClick={() => removeSource(row.path)}>
                      Remove source
                    </DropdownItem>
                  )}
                </DropdownContent>
              </Dropdown>
            );
          })}
        </div>
      </div>

      <div className="zc-form">
        <div className="zc-title">Add a source</div>
        <div className="zc-row">
          <input
            type="text"
            className={`zc-input${validation.status === 'invalid' ? ' invalid' : ''}`}
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addSource();
            }}
            placeholder="/home/user/.elara/profiles"
            spellCheck={false}
          />
          <button type="button" className="zc-btn" disabled={!canAdd} onClick={addSource}>
            Add
          </button>
        </div>

        {validation.status === 'valid' && (
          <div className="zc-card zc-preview">
            <SourceCardBody
              row={{
                path: newPath.trim(),
                label: baseName(newPath.trim()),
                builtin: false,
              }}
              state={previewState}
              defaultExpanded
            />
          </div>
        )}

        {needsSubpath && (
          <div className="zc-field">
            <label>Subpath</label>
            <Dropdown
              align="start"
              side="bottom"
              sideOffset={6}
              className="zs-dd"
              minWidth="trigger"
            >
              <DropdownTrigger asChild>
                <button type="button" className="zc-input zc-select">
                  <span
                    style={{
                      color: newSubpath
                        ? 'var(--vscode-foreground)'
                        : 'var(--vscode-input-placeholderForeground)',
                    }}
                  >
                    {newSubpath || 'Select subpath...'}
                  </span>
                  <Chevron />
                </button>
              </DropdownTrigger>
              <DropdownContent className="zs-dd-content">
                {validation.subpaths.map((sp) => (
                  <DropdownItem key={sp} onClick={() => setNewSubpath(sp)}>
                    {sp}
                  </DropdownItem>
                ))}
              </DropdownContent>
            </Dropdown>
          </div>
        )}

        {renderValidation()}
      </div>
    </div>
  );
};

export default ChromeSettings;
