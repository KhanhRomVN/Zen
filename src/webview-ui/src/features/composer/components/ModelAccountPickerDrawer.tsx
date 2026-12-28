import React, { useState, useMemo, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Search, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Avatar } from '@/shared/components/ui/Avatar';
import { listChromiumProfiles } from '@/features/account/services/chromium-profile.service';
import type { ChromiumProfileEntry } from '@/features/account/services/chromium-profile.service';
import { useSettings } from '@/context/SettingsContext';
import { startMcpBridge } from '@/features/chat/mcp/mcp-bridge';
import { Drawer } from '@/shared/components/ui/Drawer';
import { getClientId } from '../utils/client_id.util';
import { useDbFetch } from '@/shared/hooks/useDbFetch';
import { AccountTooltip } from '@/features/account/account.exports';
import type { FlatAccount } from '@/features/account/account.exports';
import { accountsKey, cacheGet, cacheSet } from '../stores/provider-model-cache.store';
import { ModelTooltip, ModelStep, AccountStep } from './ModelAccountBadge';
import { fetchModelUsage, type ModelUsage } from '../stores/model-usage.store';
import { EFFORT_COLOR, EFFORT_LABEL, getModelEffortInfo } from './EffortDropdown';
import type {
  Provider,
  Account,
  ProviderModelDrawerProps,
} from '../types/model-account-picker.types';

// ─── MCP Profile Picker ───────────────────────────────────────────────────────
interface ProfileCardProps {
  sourcePath?: string;
  sourceLabel?: string;
  isBuiltinSource?: boolean;
  sourceTabs?: React.ReactNode;
  selectedModel: any;
  onSelect: ProviderModelDrawerProps['onSelect'];
  onClose: () => void;
}

type ProfilesState =
  { status: 'loading' } | { status: 'error' } | { status: 'done'; entries: ChromiumProfileEntry[] };

export const ProfileCard: React.FC<ProfileCardProps> = ({
  sourcePath,
  sourceLabel,
  isBuiltinSource,
  sourceTabs,
  selectedModel,
  onSelect,
  onClose,
}) => {
  const { apiUrl } = useSettings();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<ProfilesState>({ status: 'loading' });
  const [pendingFolder, setPendingFolder] = useState<string | null>(null);

  useEffect(() => {
    if (sourcePath === undefined) return;
    let cancelled = false;
    setState({ status: 'loading' });
    listChromiumProfiles(isBuiltinSource ? '' : sourcePath)
      .then((r) => {
        const entries: ChromiumProfileEntry[] =
          r.profiles.length > 0 ? r.profiles : r.folders.map((f: string) => ({ folder: f }));
        if (!cancelled) setState({ status: 'done', entries });
      })
      .catch((err) => {
        console.error('[ProfileCard] listChromiumProfiles failed:', err);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [sourcePath, isBuiltinSource]);

  const note = (text: string) => (
    <div
      style={{
        textAlign: 'center',
        color: 'var(--secondary-text)',
        padding: '20px',
        fontSize: '12px',
      }}
    >
      {text}
    </div>
  );

  const startSession = async (folder: string, name: string) => {
    setPendingFolder(folder);
    try {
      await fetch(`${apiUrl}/v1/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chromium_profile_dir: isBuiltinSource ? '' : sourcePath || '' }),
      });
      const res = await fetch(`${apiUrl}/v1/mcp/${selectedModel.provider_id}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: name, profile_folder: folder }),
      });
      const result = await res.json();
      if (!result.success || !result.data?.accountId) {
        throw new Error(result.message ?? 'Cannot start ChatGPT MCP session');
      }
      await startMcpBridge(apiUrl);
      const selection = {
        providerId: selectedModel.provider_id,
        modelId: selectedModel.id,
        accountId: result.data.accountId,
        email: name,
        accountProviderId: selectedModel.provider_id,
        profile_folder: folder,
      };
      onSelect(selection);
      onClose();
    } catch (err) {
      console.error('[ProfileCard] start session failed', err);
    } finally {
      setPendingFolder(null);
    }
  };

  const ellipsis: React.CSSProperties = {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };

  const renderList = () => {
    if (state.status === 'loading') return note('Scanning profiles...');
    if (state.status === 'error') return note('Could not read this folder');
    const q = query.toLowerCase();
    const filtered = state.entries.filter((e) => (e.label || e.folder).toLowerCase().includes(q));
    if (filtered.length === 0) return note('No profiles found');
    return filtered.map((entry) => {
      const name = entry.label || entry.folder;
      // ASSUMED: dòng 2 là tên thư mục profile; khi không có label (source custom) thì dùng tên source.
      const subtitle =
        entry.label && entry.label !== entry.folder
          ? entry.folder
          : sourceLabel
            ? `${sourceLabel}/${entry.folder}`
            : entry.folder;
      const isPending = pendingFolder === entry.folder;
      const isLocked = pendingFolder !== null;
      return (
        <div
          key={entry.folder}
          title={entry.folder}
          onClick={() => {
            if (!isLocked) void startSession(entry.folder, name);
          }}
          style={{
            padding: '8px 12px',
            cursor: isLocked ? 'default' : 'pointer',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            transition: 'background-color 0.2s, opacity 0.2s',
            opacity: isLocked && !isPending ? 0.45 : 1,
            backgroundColor: isPending ? 'var(--hover-bg)' : 'transparent',
          }}
          onMouseEnter={(e) => {
            if (!isLocked) e.currentTarget.style.backgroundColor = 'var(--hover-bg)';
          }}
          onMouseLeave={(e) => {
            if (!isLocked) e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          <Avatar src={entry.avatar} seed={name} size={24} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
            <span style={{ ...ellipsis, fontSize: 13, color: 'var(--primary-text)' }}>{name}</span>
            {subtitle && (
              <span style={{ ...ellipsis, fontSize: 11, color: 'var(--secondary-text)' }}>
                {isPending ? 'Opening profile...' : subtitle}
              </span>
            )}
          </div>
          {isPending && (
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, ease: 'linear', duration: 0.9 }}
              style={{ display: 'flex', color: 'var(--secondary-text)', flexShrink: 0 }}
            >
              <Loader2 size={16} />
            </motion.span>
          )}
        </div>
      );
    });
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: 'var(--tertiary-bg)',
      }}
    >
      <div style={{ position: 'relative', padding: '12px 12px 0 12px', flexShrink: 0 }}>
        <div
          style={{
            position: 'absolute',
            left: '22px',
            top: '12px',
            height: '34px',
            display: 'flex',
            alignItems: 'center',
            pointerEvents: 'none',
          }}
        >
          <Search
            size={14}
            style={{ color: 'var(--vscode-input-placeholderForeground, var(--secondary-text))' }}
          />
        </div>
        <input
          autoFocus
          type="text"
          placeholder="Search profiles..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={pendingFolder !== null}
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
      </div>
      {sourceTabs}
      <div className="custom-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
        {renderList()}
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
const ModelAccountPickerDrawer: React.FC<ProviderModelDrawerProps> = ({
  isOpen,
  onClose,
  providers,
  isLoadingProviders = false,
  onRefresh,
  cacheScope,
  currentProviderId,
  currentModelId,
  currentAccountId,
  currentEffort,
  onSelect: onSelectProp,
  showEffortPicker,
}) => {
  const onSelect = onSelectProp;
  const [emailProviderIds, setEmailProviderIds] = useState<Set<string>>(new Set());
  const dbFetch = useDbFetch();
  const [usage, setUsage] = useState<ModelUsage>({});

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetchModelUsage(dbFetch)
      .then((next) => {
        if (!cancelled) setUsage(next);
      })
      .catch((err) => console.warn('[ModelUsage] fetch failed, keeping previous order', err));
    return () => {
      cancelled = true;
    };
  }, [isOpen, dbFetch]);
  const [step, setStep] = useState<'model' | 'account'>('model');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModel, setSelectedModel] = useState<any | null>(null);
  const [providerAccounts, setProviderAccounts] = useState<Account[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [accountSearchQuery, setAccountSearchQuery] = useState('');
  const [collapsedProviders, setCollapsedProviders] = useState<Set<string>>(new Set());

  // tooltip state — follow mouse cursor directly (model tooltip)
  const [tooltipModel, setTooltipModel] = useState<{
    model: any;
    x: number;
    y: number;
  } | null>(null);
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mousePos = useRef({ x: 0, y: 0 });
  const activeRowRect = useRef<DOMRect | null>(null);

  // account tooltip state
  const [tooltipAccount, setTooltipAccount] = useState<{
    account: FlatAccount;
    providerConfig: any;
    x: number;
    y: number;
  } | null>(null);

  // Track global mouse position — hide tooltip when cursor leaves the active row bounds
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      mousePos.current = { x: e.clientX, y: e.clientY };

      if (tooltipModel && activeRowRect.current) {
        const r = activeRowRect.current;
        const PADDING = 4;
        const outside =
          e.clientX < r.left - PADDING ||
          e.clientX > r.right + PADDING ||
          e.clientY < r.top - PADDING ||
          e.clientY > r.bottom + PADDING;
        if (outside) {
          setTooltipModel(null);
          activeRowRect.current = null;
        } else {
          setTooltipModel((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
        }
      }

      // Update account tooltip position
      setTooltipAccount((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
    };
    window.addEventListener('mousemove', onMouseMove);
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, [tooltipModel]);

  // Reset state when drawer opens
  useEffect(() => {
    if (isOpen) {
      setStep('model');
      setSearchQuery('');
      setAccountSearchQuery('');
      setSelectedModel(null);
      setProviderAccounts([]);
      setTooltipModel(null);
    }
  }, [isOpen]);

  // Fetch accounts when moving to account step (poll mỗi 15s để cập nhật badge)
  useEffect(() => {
    const isMcpProvider =
      (providers.find((p) => p.provider_id === selectedModel?.provider_id) as any)
        ?.connection_type === 'mcp';
    if (step === 'account' && selectedModel && !isMcpProvider) {
      let isMounted = true;
      const url = `/v1/accounts?page=1&limit=50&provider_id=${selectedModel.provider_id}&clientId=${encodeURIComponent(getClientId())}`;

      const cacheKey = accountsKey(cacheScope ?? 'default', selectedModel.provider_id);
      const cachedAccounts = cacheGet<Account[]>(cacheKey);
      if (cachedAccounts) setProviderAccounts(cachedAccounts);

      const load = (showLoading: boolean) => {
        if (showLoading && !cachedAccounts) setIsLoadingAccounts(true);
        dbFetch(url)
          .then((res) => res.json())
          .then((result) => {
            if (result.success && result.data?.accounts) {
              cacheSet(cacheKey, result.data.accounts);
              if (isMounted) setProviderAccounts(result.data.accounts);
            } else if (isMounted) {
              console.warn('[QuickSwitchDrawer] No accounts in response:', result);
            }
          })
          .catch((err) => console.error('[QuickSwitchDrawer] Provider accounts fetch error:', err))
          .finally(() => {
            if (isMounted && showLoading) setIsLoadingAccounts(false);
          });
      };

      load(true);
      const intervalId = setInterval(() => load(false), 15000);
      return () => {
        isMounted = false;
        clearInterval(intervalId);
      };
    }
    // dbFetch tự đổi identity khi apiUrl đổi → refetch đúng.
  }, [step, selectedModel, dbFetch, cacheScope, providers]);

  const emailQuery = searchQuery.trim().length >= 3 ? searchQuery.trim() : '';

  useEffect(() => {
    setEmailProviderIds(new Set());
    if (!emailQuery) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      // ASSUMED: 200 account khớp là đủ cho một lần tìm theo email
      dbFetch(`/v1/accounts?page=1&limit=200&email=${encodeURIComponent(emailQuery)}`)
        .then((res) => res.json())
        .then((result) => {
          if (!cancelled)
            setEmailProviderIds(
              new Set<string>((result.data?.accounts ?? []).map((a: any) => a.provider_id)),
            );
        })
        .catch((err) => console.error('[QuickSwitchDrawer] Email search error:', err));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [emailQuery, dbFetch]);

  // getFavicon moved to @/shared/utils/favicon.util

  // Helper: kiểm tra provider có yêu cầu auth không
  const providerNeedsAuth = (provider: Provider): boolean => {
    if ((provider as any).account_selection === 'auto') return false;
    const raw = (provider as any).auth_method ?? (provider as any).auth_methods;
    if (!raw) return false;
    if (Array.isArray(raw))
      return raw.filter((m: any) => typeof m === 'string' && m.length > 0).length > 0;
    if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw.trim());
        return Array.isArray(parsed) ? parsed.filter((m: any) => m).length > 0 : false;
      } catch {
        return (
          raw
            .trim()
            .split(/[,;|\s]+/)
            .filter((m: string) => m.length > 0).length > 0
        );
      }
    }
    return false;
  };

  const filteredProviders = useMemo(() => {
    if (!Array.isArray(providers)) {
      console.warn(
        `[ModelAccountPickerDrawer] EARLY RETURN: providers is not array: ${typeof providers}`,
      );
      return [];
    }

    const normalizedQuery = (searchQuery || '').toLowerCase();
    const filtered = providers.filter((p, idx) => {
      if (!p) {
        console.warn(`[ModelAccountPickerDrawer] SKIP: provider[${idx}] is null/undefined`);
        return false;
      }
      const result = p.is_enabled !== false;
      return result;
    });

    const mapped = filtered.map((provider, idx) => {
      const providerName = provider.provider_name || '';
      const providerNameLower = providerName.toLowerCase();
      const providerNameMatch =
        emailProviderIds.has(provider.provider_id) || providerNameLower.includes(normalizedQuery);
      const filteredModels = providerNameMatch
        ? provider.models || []
        : (provider.models || []).filter((m, mIdx) => {
            if (!m) {
              console.warn(
                `[ModelAccountPickerDrawer] SKIP: model[${mIdx}] is null/undefined in provider ${provider.provider_id}`,
              );
              return false;
            }

            const mName = m.name || '';
            const mId = m.id || '';
            const mNameLower = mName.toLowerCase();
            const mIdLower = mId.toLowerCase();

            const nameMatch = mNameLower.includes(normalizedQuery);
            const idMatch = mIdLower.includes(normalizedQuery);
            const result = nameMatch || idMatch;
            return result;
          });

      const result = { ...provider, models: filteredModels };
      return result;
    });

    const final = mapped.filter(
      (p) =>
        p.models.length > 0 ||
        emailProviderIds.has(p.provider_id) ||
        (!!(p as any).models_error &&
          (p.provider_name || '').toLowerCase().includes(normalizedQuery)),
    );

    const efforts = Object.keys(EFFORT_LABEL);
    const countOf = (providerId: string, modelId: string) =>
      [modelId, ...efforts.map((e) => `${modelId}-${e}`)].reduce(
        (sum, id) => sum + (usage[`${providerId}/${id}`] ?? 0),
        0,
      );
    const topCount = (p: Provider) =>
      Math.max(0, ...p.models.map((m) => countOf(p.provider_id, m.id)));

    const ranked = final.map((p) => ({
      ...p,
      models: [...p.models].sort((a, b) => countOf(p.provider_id, b.id) - countOf(p.provider_id, a.id)),
    }));
    const sorted = ranked.sort((a, b) => {
      const byUsage = topCount(b) - topCount(a);
      if (byUsage) return byUsage;
      const aIsCurrent = a.provider_id === currentProviderId ? 0 : 1;
      const bIsCurrent = b.provider_id === currentProviderId ? 0 : 1;
      if (aIsCurrent !== bIsCurrent) return aIsCurrent - bIsCurrent;
      const aHasModels = a.models.length > 0 ? 0 : 1;
      const bHasModels = b.models.length > 0 ? 0 : 1;
      return aHasModels - bHasModels;
    });
    return sorted;
  }, [providers, searchQuery, currentProviderId, emailQuery, emailProviderIds, usage]);

  const handleModelMouseEnter = (model: any, e: React.MouseEvent<HTMLDivElement>) => {
    activeRowRect.current = e.currentTarget.getBoundingClientRect();
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    tooltipTimer.current = setTimeout(() => {
      const { x, y } = mousePos.current;
      setTooltipModel({ model, x, y });
    }, 100);
  };

  // mouseleave is unreliable in VSCode webview — hide is handled by mousemove bounds check above
  const handleModelMouseLeave = () => {
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    setTooltipModel((prev) => {
      if (prev === null) return null;
      return prev;
    });
  };

  const toggleProvider = (providerId: string) => {
    setCollapsedProviders((prev) => {
      const next = new Set(prev);
      if (next.has(providerId)) {
        next.delete(providerId);
      } else {
        next.add(providerId);
      }
      return next;
    });
  };

  if (!isOpen) return null;

  const effortInfo = showEffortPicker
    ? getModelEffortInfo(providers, selectedModel?.provider_id, selectedModel?.id)
    : null;

  return (
    <>
      <Drawer
        portal
        open
        onClose={onClose}
        height="80vh"
        maxHeight="80vh"
        zIndex={1000}
        onBack={
          step === 'account'
            ? () => {
                setStep('model');
                setAccountSearchQuery('');
              }
            : undefined
        }
        title={step === 'model' ? 'Quick Switch' : 'Select Account'}
        description={
          step === 'model'
            ? 'Choose a model to continue'
            : selectedModel
              ? `${selectedModel.provider_id}/${selectedModel.id}`
              : ''
        }
      >
        {step === 'model' && (
          <ModelStep
            usage={usage}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onRefresh={onRefresh}
            isLoadingProviders={isLoadingProviders}
            filteredProviders={filteredProviders}
            providerNeedsAuth={providerNeedsAuth}
            collapsedProviders={collapsedProviders}
            toggleProvider={toggleProvider}
            currentProviderId={currentProviderId}
            currentModelId={currentModelId}
            currentEffort={currentEffort}
            setSelectedModel={(model: any) => {
              setSelectedModel(model);
              setAccountSearchQuery(emailProviderIds.has(model?.provider_id) ? emailQuery : '');
            }}
            setStep={setStep}
            onSelect={onSelect}
            onClose={onClose}
            onModelMouseEnter={handleModelMouseEnter}
            onModelMouseLeave={handleModelMouseLeave}
          />
        )}

        {step === 'account' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <div style={{ flex: 1, minHeight: 0 }}>
              <AccountStep
                accountSearchQuery={accountSearchQuery}
                setAccountSearchQuery={setAccountSearchQuery}
                isLoadingAccounts={isLoadingAccounts}
                providerAccounts={providerAccounts}
                providers={providers}
                currentAccountId={currentAccountId}
                selectedModel={selectedModel}
                onSelect={onSelect}
                onClose={onClose}
                setTooltipAccount={setTooltipAccount}
                effortBar={
                  effortInfo && effortInfo.options.length > 1 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '8px 12px 0' }}>
                      {effortInfo.options.map((lvl) => {
                        const active = lvl === effortInfo.effort;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setSelectedModel({ ...selectedModel, id: `${effortInfo.base}-${lvl}` })
                            }
                            style={{
                              padding: '3px 10px',
                              borderRadius: 6,
                              border: 'none',
                              outline: 'none',
                              background: `color-mix(in srgb, ${active ? EFFORT_COLOR[lvl] : 'var(--secondary-text)'} ${active ? 22 : 12}%, transparent)`,
                              color: active ? EFFORT_COLOR[lvl] : 'var(--secondary-text)',
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {EFFORT_LABEL[lvl]}
                          </button>
                        );
                      })}
                    </div>
                  ) : undefined
                }
              />
            </div>
          </div>
        )}

        <style>{`
          @keyframes slideUpDrawer {
            from { transform: translateY(100%); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
      </Drawer>

      {/* Tooltip via portal → escapes all overflow:hidden ancestors */}
      {tooltipModel &&
        ReactDOM.createPortal(
          <ModelTooltip model={tooltipModel.model} x={tooltipModel.x} y={tooltipModel.y} />,
          document.body,
        )}
      {tooltipAccount &&
        ReactDOM.createPortal(
          <AccountTooltip
            account={tooltipAccount.account}
            providerConfig={tooltipAccount.providerConfig}
            x={tooltipAccount.x}
            y={tooltipAccount.y}
            visible={true}
            statsPeriod="day"
          />,
          document.body,
        )}
    </>
  );
};

export default ModelAccountPickerDrawer;
