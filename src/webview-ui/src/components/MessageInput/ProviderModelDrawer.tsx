import React, { useState, useMemo, useEffect, useRef } from "react";
import ReactDOM from "react-dom";
import {
  Search,
  ChevronRight,
  X,
  ChevronLeft,
  ChevronDown,
  Brain,
  Circle,
  Video,
  Image,
  Activity,
  Coins,
  Volume2,
  ImagePlus,
  Film,
  SearchCheck,
  BarChart3,
  Clock,
  Zap,
  Key,
  Scale,
  ShieldCheck,
  Plane,
  Ban,
  RefreshCw,
} from "lucide-react";
import { getFaviconUrl } from "@/utils/favicon";
import { getClientId } from "@/utils/clientId";
import { formatRelativeTime } from "@/utils/relativeTime";
import { useDbFetch } from "@/services/useDbFetch";
import type { SystemPromptMode } from "@/features/chat/prompts";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "../ui/Dropdown";
import AccountTooltip from "@/features/account/components/AccountTooltip";
import type { FlatAccount } from "@/features/account/types";
import {
  DEFAULT_EFFORT,
  EFFORT_LEVELS,
  splitModelAndEffort,
} from "./EffortDropdown";
import type { EffortLevel } from "./EffortDropdown";
import { accountsKey, cacheGet, cacheSet } from "./providerModelCache";
import { compareAccountsByUsage } from "../../utils/accountSort";

interface Provider {
  provider_id: string;
  provider_name: string;
  website: string;
  is_enabled: boolean;
  models: any[];
  /** Error message khi getModels() thất bại */
  models_error?: string;
}

interface Account {
  id: string;
  name?: string;
  email?: string;
  provider_id: string;
  usage?: number;
  reset_usage_at?: string;
  period_requests?: number;
  period_tokens?: number;
  last_used_at?: number | null;
  used_by_windows?: number;
  used_by_projects?: string[];
  auth_method?: string | null;
}

interface ProviderModelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  providers: Provider[];
  isLoadingProviders?: boolean;
  apiUrl: string;
  onRefresh?: () => void;
  /** Scope cache (theo database manager đang active) */
  cacheScope?: string;
  /** Provider/model/account đang dùng — ưu tiên lên đầu và gắn badge */
  currentProviderId?: string;
  currentModelId?: string;
  currentAccountId?: string;
  /** Effort hiện tại user đang chọn trên toolbar — dùng để giữ selection khi pick model */
  currentEffort?: EffortLevel;
  onSelect: (model: {
    providerId: string;
    modelId: string;
    accountId?: string;
    email?: string;
    accountProviderId?: string;
    usage?: number | null;
    period_requests?: number | null;
    period_tokens?: number | null;
  }) => void;
}

// ─── Model Tooltip ────────────────────────────────────────────────────────────
interface ModelTooltipProps {
  model: any;
  x: number;
  y: number;
}

const BoolBadge: React.FC<{ value: boolean }> = ({ value }) => (
  <span style={{ color: value ? "#4ade80" : "#ef4444", fontWeight: 600 }}>
    {value ? "✓" : "✗"}
  </span>
);

const formatContextLength = (n: number) => {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (n >= 1_000) {
    return `${Math.round(n / 1000)}K`;
  }
  return n.toLocaleString();
};

const formatTokens = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return `${n}`;
};

const ModelTooltip: React.FC<ModelTooltipProps> = ({ model, x, y }) => {
  const hasImageUpload = model.is_image_upload === true;
  const hasVideoUpload = model.is_video_upload === true;
  const hasAudioUpload = model.is_audio_upload === true;
  const hasImageGenerator = model.is_image_generator === true;
  const hasVideoGenerator = model.is_video_generator === true;
  const hasDeepResearch = model.is_deep_research === true;

  const rows: { label: string; value: React.ReactNode }[] = [
    {
      label: "Max Context",
      value:
        model.max_context_length != null || model.context_length != null ? (
          `${Number(model.max_context_length ?? model.context_length).toLocaleString()} tokens`
        ) : (
          <span style={{ opacity: 0.4 }}>—</span>
        ),
    },
    { label: "Thinking", value: <BoolBadge value={!!model.is_thinking} /> },
    ...(model.is_search !== undefined
      ? [{ label: "Search", value: <BoolBadge value={!!model.is_search} /> }]
      : []),

    ...(hasImageUpload
      ? [{ label: "Image upload", value: <BoolBadge value={true} /> }]
      : []),
    ...(hasVideoUpload
      ? [{ label: "Video upload", value: <BoolBadge value={true} /> }]
      : []),
    ...(hasAudioUpload
      ? [{ label: "Audio upload", value: <BoolBadge value={true} /> }]
      : []),
    ...(hasImageGenerator
      ? [{ label: "Image generator", value: <BoolBadge value={true} /> }]
      : []),
    ...(hasVideoGenerator
      ? [{ label: "Video generator", value: <BoolBadge value={true} /> }]
      : []),
    ...(hasDeepResearch
      ? [{ label: "Deep research", value: <BoolBadge value={true} /> }]
      : []),
  ];

  const TOOLTIP_W = 210;
  const TOOLTIP_H = 160; // increased for description
  const OFFSET_X = 14;
  const OFFSET_Y = 10;
  const viewW = window.innerWidth;
  const viewH = window.innerHeight;

  // Default: below-right of cursor
  let left = x + OFFSET_X;
  let top = y + OFFSET_Y;
  // Flip left if near right edge
  if (left + TOOLTIP_W > viewW - 8) left = x - TOOLTIP_W - OFFSET_X;
  // Flip up if near bottom edge
  if (top + TOOLTIP_H > viewH - 8) top = y - TOOLTIP_H - OFFSET_Y;

  return (
    <div
      style={{
        position: "fixed",
        left,
        top,
        width: TOOLTIP_W,
        backgroundColor: "var(--vscode-editorHoverWidget-background, #1e1e1e)",
        border: "1px solid var(--vscode-editorHoverWidget-border, #454545)",
        borderRadius: "6px",
        padding: "8px 10px",
        fontSize: "11px",
        color: "var(--vscode-foreground)",
        lineHeight: 1.7,
        pointerEvents: "none",
        zIndex: 99999,
        boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
      }}
    >
      <div
        style={{
          fontWeight: 700,
          marginBottom: "6px",
          fontSize: "12px",
          borderBottom: "1px solid rgba(128,128,128,0.2)",
          paddingBottom: "5px",
        }}
      >
        {model.name}
      </div>
      {model.description && (
        <div
          style={{
            marginBottom: "8px",
            paddingBottom: "6px",
            borderBottom: "1px solid rgba(128,128,128,0.15)",
            fontSize: "10.5px",
            opacity: 0.85,
            fontStyle: "italic",
            lineHeight: 1.4,
            maxHeight: "60px",
            overflow: "hidden",
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
          }}
        >
          {model.description}
        </div>
      )}
      {rows.map((r) => (
        <div
          key={r.label}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <span style={{ opacity: 0.55 }}>{r.label}</span>
          <span>{r.value}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Skeleton blocks ──────────────────────────────────────────────────────────
function DrawerSkeletonLine({
  width,
  height = 10,
  radius = 4,
  style,
}: {
  width: string | number;
  height?: number;
  radius?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className="drawer-skeleton-shimmer"
      style={{
        width,
        height,
        borderRadius: radius,
        backgroundColor: "rgba(128,128,128,0.15)",
        ...style,
      }}
    />
  );
}

/** Skeleton cho danh sách model — mỗi provider 1 header + vài model row. */
function ModelListSkeleton() {
  return (
    <div>
      {[0, 1, 2].map((pi) => (
        <div key={pi} style={{ marginBottom: "16px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              marginBottom: "10px",
            }}
          >
            <DrawerSkeletonLine width={16} height={16} radius={3} />
            <DrawerSkeletonLine width={120} height={13} />
          </div>
          {[0, 1].map((mi) => (
            <div
              key={mi}
              style={{
                padding: "8px 12px",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              <DrawerSkeletonLine width="45%" height={12} />
              <DrawerSkeletonLine width="70%" height={9} />
            </div>
          ))}
        </div>
      ))}
      <style>{`
        @keyframes drawerShimmer {
          0% { opacity: 0.55; }
          50% { opacity: 1; }
          100% { opacity: 0.55; }
        }
        .drawer-skeleton-shimmer {
          animation: drawerShimmer 1.4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}

/** Skeleton cho danh sách account — avatar + email + stats. */
function AccountListSkeleton() {
  return (
    <div>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          style={{
            padding: "8px 12px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <DrawerSkeletonLine width={28} height={28} radius={7} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <DrawerSkeletonLine
              width="60%"
              height={11}
              style={{ marginBottom: "6px" }}
            />
            <div style={{ display: "flex", gap: "10px" }}>
              <DrawerSkeletonLine width={52} height={9} />
              <DrawerSkeletonLine width={52} height={9} />
            </div>
          </div>
        </div>
      ))}
      <style>{`
        @keyframes drawerShimmer {
          0% { opacity: 0.55; }
          50% { opacity: 1; }
          100% { opacity: 0.55; }
        }
        .drawer-skeleton-shimmer {
          animation: drawerShimmer 1.4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
const ProviderModelDrawer: React.FC<ProviderModelDrawerProps> = ({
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
  onSelect,
}) => {
  const dbFetch = useDbFetch();
  const [step, setStep] = useState<"model" | "account">("model");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModel, setSelectedModel] = useState<any | null>(null);
  const [providerAccounts, setProviderAccounts] = useState<Account[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [accountSearchQuery, setAccountSearchQuery] = useState("");
  const [collapsedProviders, setCollapsedProviders] = useState<Set<string>>(
    new Set(),
  );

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
          setTooltipModel((prev) =>
            prev ? { ...prev, x: e.clientX, y: e.clientY } : null,
          );
        }
      }

      // Update account tooltip position
      setTooltipAccount((prev) =>
        prev ? { ...prev, x: e.clientX, y: e.clientY } : null,
      );
    };
    window.addEventListener("mousemove", onMouseMove);
    return () => window.removeEventListener("mousemove", onMouseMove);
  }, [tooltipModel]);

  // Reset state when drawer opens
  useEffect(() => {
    if (isOpen) {
      setStep("model");
      setSearchQuery("");
      setAccountSearchQuery("");
      setSelectedModel(null);
      setProviderAccounts([]);
      setTooltipModel(null);
    }
  }, [isOpen]);

  // Fetch accounts when moving to account step (poll mỗi 15s để cập nhật badge)
  useEffect(() => {
    if (step === "account" && selectedModel) {
      let isMounted = true;
      const url = `/v1/accounts?page=1&limit=50&provider_id=${selectedModel.provider_id}&clientId=${encodeURIComponent(getClientId())}`;

      const cacheKey = accountsKey(
        cacheScope ?? "default",
        selectedModel.provider_id,
      );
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
              console.warn(
                "[QuickSwitchDrawer] No accounts in response:",
                result,
              );
            }
          })
          .catch((err) =>
            console.error(
              "[QuickSwitchDrawer] Provider accounts fetch error:",
              err,
            ),
          )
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
  }, [step, selectedModel, dbFetch, cacheScope]);

  // getFavicon moved to @/utils/favicon

  // Helper: kiểm tra provider có yêu cầu auth không
  const providerNeedsAuth = (provider: Provider): boolean => {
    const raw = (provider as any).auth_method ?? (provider as any).auth_methods;
    if (!raw) return false;
    if (Array.isArray(raw))
      return (
        raw.filter((m: any) => typeof m === "string" && m.length > 0).length > 0
      );
    if (typeof raw === "string" && raw.trim()) {
      try {
        const parsed = JSON.parse(raw.trim());
        return Array.isArray(parsed)
          ? parsed.filter((m: any) => m).length > 0
          : false;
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
        `[ProviderModelDrawer] EARLY RETURN: providers is not array: ${typeof providers}`,
      );
      return [];
    }

    const normalizedQuery = (searchQuery || "").toLowerCase();
    const filtered = providers.filter((p, idx) => {
      if (!p) {
        console.warn(
          `[ProviderModelDrawer] SKIP: provider[${idx}] is null/undefined`,
        );
        return false;
      }
      const result = p.is_enabled !== false;
      return result;
    });

    const mapped = filtered.map((provider, idx) => {
      const providerName = provider.provider_name || "";
      const providerNameLower = providerName.toLowerCase();
      const providerNameMatch = providerNameLower.includes(normalizedQuery);
      const filteredModels = providerNameMatch
        ? provider.models || []
        : (provider.models || []).filter((m, mIdx) => {
            if (!m) {
              console.warn(
                `[ProviderModelDrawer] SKIP: model[${mIdx}] is null/undefined in provider ${provider.provider_id}`,
              );
              return false;
            }

            const mName = m.name || "";
            const mId = m.id || "";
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
      (p) => p.models.length > 0 || !!(p as any).models_error,
    );

    const sorted = [...final].sort((a, b) => {
      const aIsCurrent = a.provider_id === currentProviderId ? 0 : 1;
      const bIsCurrent = b.provider_id === currentProviderId ? 0 : 1;
      if (aIsCurrent !== bIsCurrent) return aIsCurrent - bIsCurrent;
      const aHasModels = a.models.length > 0 ? 0 : 1;
      const bHasModels = b.models.length > 0 ? 0 : 1;
      return aHasModels - bHasModels;
    });
    return sorted;
  }, [providers, searchQuery, currentProviderId]);

  const handleModelMouseEnter = (
    model: any,
    e: React.MouseEvent<HTMLDivElement>,
  ) => {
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

  return (
    <>
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          height: "50vh",
          maxHeight: "50vh",
          backgroundColor: "var(--tertiary-bg)",
          borderTop: "1px solid var(--border-color)",
          boxShadow: "0 -8px 24px rgba(0, 0, 0, 0.2)",
          zIndex: 1000,
          display: "flex",
          flexDirection: "column",
          animation: "slideUpDrawer 0.25s ease-out",
          color: "var(--primary-text)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "12px 16px 12px",
            borderBottom: "1px solid var(--border-color)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {step === "account" && (
              <button
                onClick={() => {
                  setStep("model");
                  setAccountSearchQuery("");
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  padding: "6px",
                  borderRadius: "4px",
                  color: "var(--secondary-text)",
                  display: "flex",
                  alignItems: "center",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor =
                    "rgba(128,128,128,0.1)";
                  e.currentTarget.style.color = "var(--primary-text)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                  e.currentTarget.style.color = "var(--secondary-text)";
                }}
              >
                <ChevronLeft size={16} />
              </button>
            )}
            <div
              style={{ display: "flex", flexDirection: "column", gap: "2px" }}
            >
              <span
                style={{
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "var(--primary-text)",
                  letterSpacing: "0.01em",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                {step === "model" ? "Quick Switch" : "Select Account"}
              </span>
              <span
                style={{
                  fontSize: "11px",
                  color: "var(--secondary-text)",
                  opacity: 0.7,
                }}
              >
                {step === "model"
                  ? "Choose a model to continue"
                  : selectedModel
                    ? `${selectedModel.provider_id}/${selectedModel.id}`
                    : ""}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: "6px",
                borderRadius: "4px",
                color: "var(--secondary-text)",
                display: "flex",
                alignItems: "center",
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor =
                  "rgba(244, 67, 54, 0.15)";
                e.currentTarget.style.color = "#f44336";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.color = "var(--secondary-text)";
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {step === "model" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              overflow: "hidden",
            }}
          >
            {/* Search */}
            <div
              style={{
                position: "relative",
                padding: "12px 12px 0 12px",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div style={{ position: "relative", flex: 1 }}>
                <div
                  style={{
                    position: "absolute",
                    left: "10px",
                    top: 0,
                    height: "34px",
                    display: "flex",
                    alignItems: "center",
                    pointerEvents: "none",
                  }}
                >
                  <Search
                    size={14}
                    style={{
                      color:
                        "var(--vscode-input-placeholderForeground, var(--secondary-text))",
                    }}
                  />
                </div>
                <input
                  autoFocus
                  type="text"
                  placeholder="Search models..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px 8px 32px",
                    fontSize: "13px",
                    backgroundColor: "var(--input-bg)",
                    border: "none",
                    borderRadius: "8px",
                    color: "var(--primary-text)",
                    outline: "none",
                    boxSizing: "border-box",
                    height: "34px",
                  }}
                />
              </div>
              {onRefresh && (
                <button
                  onClick={onRefresh}
                  disabled={isLoadingProviders}
                  title="Refresh models"
                  style={{
                    flexShrink: 0,
                    width: "34px",
                    height: "34px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "var(--input-bg)",
                    border: "none",
                    borderRadius: "8px",
                    cursor: isLoadingProviders ? "not-allowed" : "pointer",
                    color: "var(--secondary-text)",
                    transition: "all 0.2s ease",
                    opacity: isLoadingProviders ? 0.5 : 1,
                  }}
                  onMouseEnter={(e) => {
                    if (!isLoadingProviders) {
                      e.currentTarget.style.backgroundColor = "var(--hover-bg)";
                      e.currentTarget.style.color = "var(--primary-text)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "var(--input-bg)";
                    e.currentTarget.style.color = "var(--secondary-text)";
                  }}
                >
                  <RefreshCw
                    size={14}
                    style={{
                      animation: isLoadingProviders
                        ? "spin 1s linear infinite"
                        : "none",
                    }}
                  />
                </button>
              )}
            </div>

            <div
              className="custom-scrollbar"
              style={{ flex: 1, overflowY: "auto", padding: "12px" }}
            >
              {isLoadingProviders ? (
                <ModelListSkeleton />
              ) : (
                filteredProviders.map((provider) => {
                  const hasModels = provider.models.length > 0;
                  const needsAuth = providerNeedsAuth(provider);
                  const isCollapsed = collapsedProviders.has(
                    provider.provider_id,
                  );

                  return (
                    <div
                      key={provider.provider_id}
                      style={{ marginBottom: "16px" }}
                    >
                      {/* Provider header */}
                      <div
                        onClick={() => toggleProvider(provider.provider_id)}
                        style={{
                          fontSize: "14px",
                          fontWeight: 700,
                          color: "var(--primary-text)",
                          paddingBottom: "5px",
                          marginBottom: "8px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          cursor: "pointer",
                          userSelect: "none",
                        }}
                      >
                        {(() => {
                          const favUrl = getFaviconUrl(provider.website);
                          if (!favUrl || favUrl === "/favicon-fallback.png")
                            return null;

                          return (
                            <div
                              style={{
                                width: "16px",
                                height: "16px",
                                borderRadius: "3px",
                                backgroundColor: "rgba(128,128,128,0.1)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                overflow: "hidden",
                                flexShrink: 0,
                              }}
                            >
                              <img
                                src={favUrl}
                                alt=""
                                loading="eager"
                                decoding="async"
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "contain",
                                }}
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.opacity =
                                    "0";
                                }}
                              />
                            </div>
                          );
                        })()}
                        {provider.provider_name || provider.provider_id}
                        {/* Models error badge */}
                        {provider.models_error &&
                          (() => {
                            const isNoAccountError =
                              provider.models_error.startsWith(
                                "No accounts configured",
                              );
                            return (
                              <span
                                title={provider.models_error}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "3px",
                                  fontSize: "10px",
                                  fontWeight: 500,
                                  padding: "1px 6px",
                                  borderRadius: "4px",
                                  backgroundColor: isNoAccountError
                                    ? "rgba(234, 179, 8, 0.1)"
                                    : "rgba(239, 68, 68, 0.1)",
                                  color: isNoAccountError
                                    ? "#eab308"
                                    : "#ef4444",
                                  maxWidth: "200px",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                <span
                                  style={{ fontSize: "9px", flexShrink: 0 }}
                                >
                                  {isNoAccountError ? "⚠" : "✕"}
                                </span>
                                {isNoAccountError
                                  ? "No accounts"
                                  : "Error fetching models"}
                              </span>
                            );
                          })()}
                        {/* No models badge */}
                        {!hasModels && !provider.models_error && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                              fontSize: "10px",
                              fontWeight: 500,
                              padding: "1px 6px",
                              borderRadius: "4px",
                              backgroundColor: "rgba(239, 68, 68, 0.1)",
                              color: "#ef4444",
                            }}
                          >
                            <span style={{ fontSize: "9px" }}>✕</span>
                            No models
                          </span>
                        )}
                        {/* Collapse toggle for providers with auth */}
                        {needsAuth && (
                          <span
                            style={{
                              marginLeft: "auto",
                              display: "flex",
                              alignItems: "center",
                            }}
                          >
                            {isCollapsed ? (
                              <ChevronRight size={15} />
                            ) : (
                              <ChevronDown size={15} />
                            )}
                          </span>
                        )}
                      </div>

                      {!isCollapsed && (
                        <>
                          {/* Error message khi getModels() thất bại */}
                          {provider.models_error &&
                            (() => {
                              const isNoAccountError =
                                provider.models_error.startsWith(
                                  "No accounts configured",
                                );
                              return (
                                <div
                                  style={{
                                    padding: "8px 12px",
                                    borderRadius: "6px",
                                    backgroundColor: isNoAccountError
                                      ? "rgba(234, 179, 8, 0.07)"
                                      : "rgba(239, 68, 68, 0.07)",
                                    border: isNoAccountError
                                      ? "1px solid rgba(234, 179, 8, 0.2)"
                                      : "1px solid rgba(239, 68, 68, 0.2)",
                                    fontSize: "11px",
                                    color: isNoAccountError
                                      ? "#eab308"
                                      : "#ef4444",
                                    lineHeight: 1.5,
                                    wordBreak: "break-word",
                                  }}
                                >
                                  <span style={{ opacity: 0.85 }}>
                                    {provider.models_error}
                                  </span>
                                </div>
                              );
                            })()}
                          {/* Model rows */}
                          {hasModels &&
                            (() => {
                              // Dedup: gom các entry cùng base model (khác effort) thành 1 row.
                              const seen = new Set<string>();
                              const dedupedModels = provider.models.filter(
                                (m: any) => {
                                  const { base } = splitModelAndEffort(m.id);
                                  if (seen.has(base)) return false;
                                  seen.add(base);
                                  return true;
                                },
                              );
                              const isCurrentProvider =
                                provider.provider_id === currentProviderId;
                              const currentBase = currentModelId
                                ? splitModelAndEffort(currentModelId).base
                                : null;
                              const isCurrentModelRow = (m: any) =>
                                isCurrentProvider &&
                                currentBase !== null &&
                                splitModelAndEffort(m.id).base === currentBase;
                              return [...dedupedModels]
                                .sort(
                                  (a: any, b: any) =>
                                    Number(isCurrentModelRow(b)) -
                                    Number(isCurrentModelRow(a)),
                                )
                                .map((model: any) => {
                                  const isCurrentModel =
                                    isCurrentModelRow(model);
                                  const successColor =
                                    model.success_rate >= 80
                                      ? "#4ade80"
                                      : model.success_rate >= 50
                                        ? "#facc15"
                                        : "#f87171";
                                  return (
                                    <div
                                      key={model.id}
                                      onClick={() => {
                                        const { base: baseId } =
                                          splitModelAndEffort(model.id);
                                        const availableEfforts = (
                                          provider.models as any[]
                                        )
                                          .map((m: any) =>
                                            splitModelAndEffort(m.id),
                                          )
                                          .filter(
                                            (parsed) =>
                                              parsed.base === baseId &&
                                              parsed.effort !== null,
                                          )
                                          .map(
                                            (parsed) =>
                                              parsed.effort as EffortLevel,
                                          );
                                        // Ưu tiên: effort hiện tại user đang chọn → DEFAULT_EFFORT → effort đầu tiên khả dụng
                                        const pickedEffort =
                                          currentEffort &&
                                          availableEfforts.includes(
                                            currentEffort,
                                          )
                                            ? currentEffort
                                            : availableEfforts.includes(
                                                  DEFAULT_EFFORT,
                                                )
                                              ? DEFAULT_EFFORT
                                              : EFFORT_LEVELS.find((lvl) =>
                                                  availableEfforts.includes(
                                                    lvl,
                                                  ),
                                                );
                                        const finalModelId = pickedEffort
                                          ? `${baseId}-${pickedEffort}`
                                          : model.id;

                                        if (needsAuth) {
                                          setSelectedModel({
                                            ...model,
                                            id: finalModelId,
                                            provider_id: provider.provider_id,
                                          });
                                          setStep("account");
                                        } else {
                                          onSelect({
                                            providerId: provider.provider_id,
                                            modelId: finalModelId,
                                          });
                                          onClose();
                                        }
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor =
                                          "var(--hover-bg)";
                                        handleModelMouseEnter(model, e);
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor =
                                          "transparent";
                                        handleModelMouseLeave();
                                      }}
                                      style={{
                                        padding: "8px 12px",
                                        cursor: "pointer",
                                        borderRadius: "6px",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "4px",
                                      }}
                                    >
                                      {/* Dòng 1: model.name + badges + capabilities */}
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "6px",
                                          flexWrap: "wrap",
                                        }}
                                      >
                                        <span
                                          style={{
                                            fontSize: "13px",
                                            fontWeight: 600,
                                            color: "var(--primary-text)",
                                          }}
                                        >
                                          {splitModelAndEffort(model.id)
                                            .base === model.id
                                            ? model.name
                                            : (() => {
                                                const effortSuffixes = [
                                                  "Low",
                                                  "Medium",
                                                  "High",
                                                  "Extra",
                                                  "Max",
                                                ];
                                                let baseName = model.name;
                                                for (const s of effortSuffixes) {
                                                  if (
                                                    baseName.endsWith(` ${s}`)
                                                  ) {
                                                    baseName = baseName.slice(
                                                      0,
                                                      -(s.length + 1),
                                                    );
                                                    break;
                                                  }
                                                }
                                                return baseName;
                                              })()}
                                        </span>
                                        {isCurrentModel && (
                                          <span
                                            style={{
                                              display: "inline-flex",
                                              alignItems: "center",
                                              fontSize: "9px",
                                              fontWeight: 600,
                                              padding: "1px 6px",
                                              borderRadius: "4px",
                                              backgroundColor:
                                                "rgba(34, 197, 94, 0.16)",
                                              color: "#22c55e",
                                              textTransform: "uppercase",
                                              letterSpacing: "0.02em",
                                            }}
                                          >
                                            In use
                                          </span>
                                        )}
                                        {model.is_thinking && (
                                          <span
                                            style={{
                                              display: "inline-flex",
                                              alignItems: "center",
                                              gap: "4px",
                                              fontSize: "10px",
                                              fontWeight: 500,
                                              padding: "1px 6px",
                                              borderRadius: "4px",
                                              backgroundColor:
                                                "rgba(167,139,250,0.12)",
                                              color: "#a78bfa",
                                            }}
                                          >
                                            <Brain size={11} />
                                            Thinking
                                          </span>
                                        )}
                                        {model.is_search && (
                                          <Search
                                            size={12}
                                            style={{
                                              color: "var(--secondary-text)",
                                            }}
                                          />
                                        )}
                                        {model.max_context_length != null && (
                                          <span
                                            style={{
                                              fontSize: "10.5px",
                                              color: "var(--secondary-text)",
                                              opacity: 0.7,
                                            }}
                                          >
                                            {formatContextLength(
                                              model.max_context_length,
                                            )}
                                          </span>
                                        )}
                                        {model.is_video_upload && (
                                          <Video
                                            size={12}
                                            style={{ color: "#8b5cf6" }}
                                          />
                                        )}
                                        {model.is_audio_upload && (
                                          <Volume2
                                            size={12}
                                            style={{ color: "#f59e0b" }}
                                          />
                                        )}
                                        {model.is_image_upload && (
                                          <Image
                                            size={12}
                                            style={{ color: "#10b981" }}
                                          />
                                        )}
                                        {model.is_image_generator && (
                                          <ImagePlus
                                            size={12}
                                            style={{ color: "#ec4899" }}
                                          />
                                        )}
                                        {model.is_video_generator && (
                                          <Film
                                            size={12}
                                            style={{ color: "#a855f7" }}
                                          />
                                        )}
                                        {model.is_deep_research && (
                                          <SearchCheck
                                            size={12}
                                            style={{ color: "#06b6d4" }}
                                          />
                                        )}
                                        {model.success_rate != null && (
                                          <span
                                            style={{
                                              marginLeft: "auto",
                                              display: "inline-flex",
                                              alignItems: "center",
                                              gap: "4px",
                                              fontSize: "11px",
                                              color: successColor,
                                              flexShrink: 0,
                                            }}
                                          >
                                            <Circle
                                              size={10}
                                              fill={successColor}
                                              color={successColor}
                                            />
                                            {model.success_rate.toFixed(1)}%
                                          </span>
                                        )}
                                      </div>

                                      {/* Dòng 2: description */}
                                      {model.description && (
                                        <div
                                          style={{
                                            fontSize: "11px",
                                            color: "var(--secondary-text)",
                                            opacity: 0.7,
                                            lineHeight: 1.4,
                                            display: "-webkit-box",
                                            WebkitLineClamp: 1,
                                            WebkitBoxOrient: "vertical",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                          }}
                                        >
                                          {model.description}
                                        </div>
                                      )}
                                    </div>
                                  );
                                });
                            })()}
                        </>
                      )}
                    </div>
                  );
                })
              )}

              {!isLoadingProviders && filteredProviders.length === 0 && (
                <div
                  style={{
                    textAlign: "center",
                    color: "var(--secondary-text)",
                    padding: "20px",
                    fontSize: "12px",
                  }}
                >
                  No models found
                </div>
              )}
            </div>
          </div>
        )}

        {step === "account" && (
          /* Account step */
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              overflow: "hidden",
              backgroundColor: "var(--tertiary-bg)",
            }}
          >
            <div
              style={{
                position: "relative",
                padding: "12px 12px 0 12px",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: "22px",
                  top: "12px",
                  height: "34px",
                  display: "flex",
                  alignItems: "center",
                  pointerEvents: "none",
                }}
              >
                <Search
                  size={14}
                  style={{
                    color:
                      "var(--vscode-input-placeholderForeground, var(--secondary-text))",
                  }}
                />
              </div>
              <input
                autoFocus
                type="text"
                placeholder="Search accounts..."
                value={accountSearchQuery}
                onChange={(e) => setAccountSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 12px 8px 32px",
                  fontSize: "13px",
                  backgroundColor: "var(--input-bg)",
                  border: "none",
                  borderRadius: "8px",
                  color: "var(--primary-text)",
                  outline: "none",
                  boxSizing: "border-box",
                  height: "34px",
                }}
              />
            </div>

            <div
              className="custom-scrollbar"
              style={{ flex: 1, overflowY: "auto", padding: "12px" }}
            >
              {isLoadingAccounts ? (
                <AccountListSkeleton />
              ) : providerAccounts.length > 0 ? (
                (() => {
                  const filtered = providerAccounts.filter((acc) =>
                    (acc.email || "")
                      .toLowerCase()
                      .includes(accountSearchQuery.toLowerCase()),
                  );
                  if (filtered.length === 0) {
                    return (
                      <div
                        style={{
                          textAlign: "center",
                          color: "var(--secondary-text)",
                          padding: "20px",
                          fontSize: "12px",
                        }}
                      >
                        No accounts match your search.
                      </div>
                    );
                  }
                  return [...filtered]
                    .sort(
                      (a, b) =>
                        Number(b.id === currentAccountId) -
                          Number(a.id === currentAccountId) ||
                        compareAccountsByUsage(a, b),
                    )
                    .map((acc) => {
                      const isCurrentAccount = acc.id === currentAccountId;
                      // Tìm providerConfig cho account tooltip
                      const accProviderConfig = providers.find(
                        (p: any) => p.provider_id === acc.provider_id,
                      );
                      // Cast acc thành FlatAccount cho AccountTooltip
                      const flatAcc: FlatAccount = {
                        id: acc.id,
                        provider_id: acc.provider_id,
                        email: acc.email ?? "",
                        credential: "",
                        usage: acc.usage ?? undefined,
                        reset_usage_at: acc.reset_usage_at ?? undefined,
                        period_requests: acc.period_requests ?? undefined,
                        period_tokens: acc.period_tokens ?? undefined,
                        auth_method: acc.auth_method ?? undefined,
                      };
                      return (
                        <div
                          key={acc.id}
                          onClick={() => {
                            onSelect({
                              providerId: selectedModel.provider_id,
                              modelId: selectedModel.id,
                              accountId: acc.id,
                              email: acc.email,
                              accountProviderId: acc.provider_id,
                              usage: acc.usage ?? null,
                              period_requests: acc.period_requests ?? null,
                              period_tokens: acc.period_tokens ?? null,
                            });
                            onClose();
                          }}
                          style={{
                            padding: "8px 12px",
                            cursor: "pointer",
                            borderRadius: "8px",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            transition: "background-color 0.2s",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor =
                              "var(--hover-bg)";
                            setTooltipAccount({
                              account: flatAcc,
                              providerConfig: accProviderConfig,
                              x: e.clientX,
                              y: e.clientY,
                            });
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor =
                              "transparent";
                            setTooltipAccount(null);
                          }}
                        >
                          <div
                            style={{
                              width: "28px",
                              height: "28px",
                              borderRadius: "7px",
                              backgroundColor: "rgba(128,128,128,0.1)",
                              color: "var(--secondary-text)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "13px",
                              fontWeight: 600,
                              flexShrink: 0,
                            }}
                          >
                            {(
                              acc.email?.[0] ||
                              acc.name?.[0] ||
                              "?"
                            ).toUpperCase()}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span
                              style={{
                                fontSize: "13px",
                                fontWeight: 500,
                                color: "var(--primary-text)",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                minWidth: 0,
                              }}
                            >
                              <span
                                style={{
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {acc.email || acc.name || acc.id}
                              </span>
                              {acc.auth_method &&
                                (() => {
                                  const method = acc.auth_method;
                                  const baseUri = (window as any)
                                    .__zenImagesUri as string | undefined;
                                  const knownIcons = ["google", "github", "x"];
                                  const hasIcon =
                                    knownIcons.includes(method) && baseUri;
                                  return (
                                    <span
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        fontSize: "11px",
                                        fontWeight: 600,
                                        padding: "2px 7px",
                                        borderRadius: "4px",
                                        backgroundColor:
                                          "rgba(128,128,128,0.1)",
                                        color: "var(--secondary-text)",
                                        letterSpacing: "0.02em",
                                        flexShrink: 0,
                                      }}
                                    >
                                      {hasIcon ? (
                                        <img
                                          src={`${baseUri}/auth_icons/${method}.svg`}
                                          alt={method}
                                          style={{
                                            width: "12px",
                                            height: "12px",
                                            objectFit: "contain",
                                          }}
                                        />
                                      ) : (
                                        <Key size={11} />
                                      )}
                                      {method}
                                    </span>
                                  );
                                })()}
                              {isCurrentAccount && (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    fontSize: "9px",
                                    fontWeight: 600,
                                    padding: "1px 6px",
                                    borderRadius: "4px",
                                    backgroundColor: "rgba(34, 197, 94, 0.16)",
                                    color: "#22c55e",
                                    flexShrink: 0,
                                    textTransform: "uppercase",
                                    letterSpacing: "0.02em",
                                  }}
                                >
                                  In use
                                </span>
                              )}
                              {(acc.used_by_projects?.length ?? 0) > 0 && (
                                <span
                                  title={`Also in use by ${acc.used_by_projects!.length} other VSCode window(s): ${acc.used_by_projects!.join(", ")}`}
                                  style={{
                                    fontSize: "10px",
                                    fontWeight: 500,
                                    color: "#eab308",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    minWidth: 0,
                                    flexShrink: 1,
                                  }}
                                >
                                  {acc.used_by_projects!.join(", ")}
                                </span>
                              )}
                            </span>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                marginTop: "2px",
                                overflow: "hidden",
                                minWidth: 0,
                              }}
                            >
                              <span
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  fontSize: "10px",
                                  color: "var(--secondary-text)",
                                  flexShrink: 0,
                                }}
                              >
                                <Activity
                                  size={11}
                                  style={{ color: "#22c55e" }}
                                />
                                {(acc.period_requests ?? 0).toLocaleString()}{" "}
                                msg
                              </span>
                              <span
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  fontSize: "10px",
                                  color: "var(--secondary-text)",
                                  flexShrink: 0,
                                }}
                              >
                                <Coins size={11} style={{ color: "#f97316" }} />
                                {formatTokens(acc.period_tokens ?? 0)} tokens
                              </span>
                              {/* Usage % — ghi trực tiếp bởi backend */}
                              {acc.usage != null &&
                                (() => {
                                  const usageNum = Number(acc.usage);
                                  const usageColor =
                                    usageNum >= 90
                                      ? "var(--vscode-editorError-foreground, #ef4444)"
                                      : usageNum >= 70
                                        ? "var(--vscode-editorWarning-foreground, #f97316)"
                                        : "var(--vscode-charts-purple, #a855f7)";
                                  return (
                                    <span
                                      title={
                                        acc.reset_usage_at
                                          ? `Resets at: ${new Date(acc.reset_usage_at).toLocaleString()}`
                                          : undefined
                                      }
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "3px",
                                        fontSize: "10px",
                                        color:
                                          usageNum >= 90
                                            ? "var(--vscode-editorError-foreground, #ef4444)"
                                            : usageNum >= 70
                                              ? "var(--vscode-editorWarning-foreground, #f97316)"
                                              : "var(--secondary-text)",
                                        flexShrink: 0,
                                      }}
                                    >
                                      <BarChart3
                                        size={10}
                                        style={{ color: usageColor }}
                                      />
                                      {usageNum.toFixed(1)}%
                                    </span>
                                  );
                                })()}
                              {/* Reset countdown */}
                              {acc.usage != null &&
                                acc.reset_usage_at != null &&
                                (() => {
                                  const resetDate = new Date(
                                    acc.reset_usage_at,
                                  );
                                  if (isNaN(resetDate.getTime())) return null;
                                  const diffMs =
                                    resetDate.getTime() - Date.now();
                                  if (diffMs <= 0) return null;
                                  const diffHours = Math.ceil(
                                    diffMs / (1000 * 60 * 60),
                                  );
                                  const label =
                                    diffHours < 1
                                      ? "Resets <1h"
                                      : diffHours < 24
                                        ? `Resets ${diffHours}h`
                                        : `Resets ${Math.ceil(diffHours / 24)}d`;
                                  return (
                                    <span
                                      title={`Usage resets at: ${resetDate.toLocaleString()}`}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "3px",
                                        fontSize: "10px",
                                        color: "#f97316",
                                        flexShrink: 0,
                                      }}
                                    >
                                      <Clock
                                        size={10}
                                        style={{ flexShrink: 0 }}
                                      />
                                      {label}
                                    </span>
                                  );
                                })()}
                              {(() => {
                                const rel = formatRelativeTime(
                                  acc.last_used_at ?? null,
                                );
                                if (!rel) return null;
                                return (
                                  <span
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      fontSize: "10px",
                                      color: "var(--secondary-text)",
                                      flexShrink: 1,
                                      overflow: "hidden",
                                      minWidth: 0,
                                    }}
                                  >
                                    <Clock
                                      size={11}
                                      style={{
                                        flexShrink: 0,
                                        color: "#3b82f6",
                                      }}
                                    />
                                    <span
                                      style={{
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {rel}
                                    </span>
                                  </span>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      );
                    });
                })()
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    color: "var(--secondary-text)",
                    padding: "20px",
                    fontSize: "12px",
                  }}
                >
                  No accounts available for this provider.
                </div>
              )}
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
      </div>

      {/* Tooltip via portal → escapes all overflow:hidden ancestors */}
      {tooltipModel &&
        ReactDOM.createPortal(
          <ModelTooltip
            model={tooltipModel.model}
            x={tooltipModel.x}
            y={tooltipModel.y}
          />,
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

export default ProviderModelDrawer;
