import type { ModelUsage } from "../stores/model-usage.store";
import { useState } from "react";
import {
  Search,
  Key,
  Activity,
  Coins,
  BarChart3,
  Clock,
  ChevronRight,
  ChevronDown,
  Brain,
  Circle,
  Video,
  Image,
  Volume2,
  ImagePlus,
  Film,
  SearchCheck,
  RefreshCw,
  Users,
} from "lucide-react";
import { getFaviconUrl } from "@/shared/utils/favicon.util";
import { formatRelativeTime } from "../utils/relative_time.util";
import { ProviderBadgeBar } from "./ProviderBadgeBar";
import { useSettings } from "@/context/SettingsContext";
import {
  compareAccountsByUsage,
  useChromeSources,
  isInsideChromeSource,
  ChromeSourceTabs,
} from "@/features/account/account.exports";
import type { FlatAccount } from "@/features/account/account.exports";
import {
  DEFAULT_EFFORT,
  EFFORT_LEVELS,
  splitModelAndEffort,
} from "./EffortDropdown";
import type { EffortLevel } from "./EffortDropdown";
import { ProfileCard } from "./ModelAccountPickerDrawer";
import type {
  Account,
  AccountTooltipState,
  Provider,
  ProviderModelDrawerProps,
} from "../types/model-account-picker.types";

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
export function ModelListSkeleton() {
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
export function AccountListSkeleton() {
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

interface ModelTooltipProps {
  model: any;
  x: number;
  y: number;
}

export const BoolBadge: React.FC<{ value: boolean }> = ({ value }) => (
  <span style={{ color: value ? "#4ade80" : "#ef4444", fontWeight: 600 }}>
    {value ? "✓" : "✗"}
  </span>
);

export const formatContextLength = (n: number) => {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (n >= 1_000) {
    return `${Math.round(n / 1000)}K`;
  }
  return n.toLocaleString();
};

export const formatTokens = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return `${n}`;
};

export const ModelTooltip: React.FC<ModelTooltipProps> = ({ model, x, y }) => {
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

type Props = {
  displayModel: any;
  displayAccount: any;
  providers: any[];

  onToggle: () => void;
};

export const ModelAccountBadge = ({
  displayModel,
  displayAccount,
  providers,
  onToggle,
}: Props) => (
  <div
    onClick={() => {
      onToggle();
    }}
    style={{
      width: "100%",
      boxSizing: "border-box",
      backgroundColor: "var(--input-bg)",
      color: "var(--primary-text)",
      // ASSUMED: divider nằm giữa topToolbar và ô nhập
      padding: "8px 12px",
      borderBottom: "1px dashed var(--border-color)",
      fontSize: "11px",
      fontWeight: 600,
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: "8px",
      cursor: "pointer",
      borderTopLeftRadius: "var(--border-radius)",
      borderTopRightRadius: "var(--border-radius)",
      transition: "all 0.2s ease",
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.backgroundColor = "var(--hover-bg)";
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = "var(--input-bg)";
    }}
    title="Click to select Model and Account"
  >
    {displayModel ? (
      <>
        {(() => {
          const prov = providers.find(
            (p: any) => p.provider_id === displayModel.providerId,
          );
          if (!prov?.website) {
            return (
              <span
                className="codicon codicon-server-process"
                style={{ fontSize: "12px" }}
              />
            );
          }

          const faviconUrl = getFaviconUrl(prov.website);
          return (
            <img
              key={faviconUrl}
              src={faviconUrl}
              alt=""
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "2px",
                objectFit: "contain",
              }}
              onLoad={() => {}}
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          );
        })()}
        {displayModel.providerId}/
        {(() => {
          // Tách effort suffix khỏi model id để hiển thị riêng
          const EFFORT_LEVELS_TRIGGER = [
            "low",
            "medium",
            "high",
            "xhigh",
            "max",
          ] as const;
          type EffortLvl = (typeof EFFORT_LEVELS_TRIGGER)[number];
          const EFFORT_COLOR_TRIGGER: Record<EffortLvl, string> = {
            low: "#6b7280",
            medium: "#3b82f6",
            high: "#10b981",
            xhigh: "#f59e0b",
            max: "#ef4444",
          };
          const EFFORT_LABEL_TRIGGER: Record<EffortLvl, string> = {
            low: "Low",
            medium: "Medium",
            high: "High",
            xhigh: "Extra",
            max: "Max",
          };
          let baseId = displayModel.id;
          let effort: EffortLvl | null = null;
          for (const lvl of EFFORT_LEVELS_TRIGGER) {
            if (displayModel.id.endsWith(`-${lvl}`)) {
              baseId = displayModel.id.slice(0, -(lvl.length + 1));
              effort = lvl;
              break;
            }
          }
          if (!effort) return <>{baseId}</>;
          const effortColor = EFFORT_COLOR_TRIGGER[effort];
          return (
            <>
              {baseId}{" "}
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  padding: "1px 5px",
                  borderRadius: "3px",
                  backgroundColor: `color-mix(in srgb, ${effortColor} 15%, transparent)`,
                  color: effortColor,
                  letterSpacing: "0.02em",
                  verticalAlign: "middle",
                }}
              >
                {EFFORT_LABEL_TRIGGER[effort]}
              </span>
            </>
          );
        })()}
        {displayAccount?.email && (
          <span
            style={{
              opacity: 0.8,
              fontStyle: "italic",
              marginLeft: "2px",
            }}
          >
            {displayAccount.email}
          </span>
        )}
        {/* period_requests + period_tokens: hiển thị độc lập, không phụ thuộc usage */}
        {displayAccount?.period_requests != null && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "2px",
              opacity: 0.75,
              marginLeft: "4px",
              color: "var(--secondary-text)",
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="9"
              height="9"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--vscode-testing-iconPassed, #22c55e)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            {Number(displayAccount.period_requests).toLocaleString()}
          </span>
        )}
        {displayAccount?.period_tokens != null && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "2px",
              opacity: 0.75,
              marginLeft: "2px",
              color: "var(--secondary-text)",
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="9"
              height="9"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--vscode-editorWarning-foreground, #f97316)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
              <path d="M7 6h1v4" />
              <path d="m16.71 13.88.7.71-2.82 2.82" />
            </svg>
            {(() => {
              const n = Number(displayAccount.period_tokens);
              if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
              if (n >= 1_000) return (n / 1_000).toFixed(1) + "k";
              return String(n);
            })()}
          </span>
        )}
        {/* usage %: chỉ hiển thị khi có */}
        {displayAccount?.usage != null &&
          (() => {
            const usageNum = Number(displayAccount.usage);
            const usageColor =
              usageNum >= 90
                ? "var(--vscode-editorError-foreground, #ef4444)"
                : usageNum >= 70
                  ? "var(--vscode-editorWarning-foreground, #f97316)"
                  : "var(--secondary-text)";
            return (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "2px",
                  opacity: 0.85,
                  marginLeft: "4px",
                  color: usageColor,
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="9"
                  height="9"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
                {usageNum.toFixed(1)}%
              </span>
            );
          })()}
      </>
    ) : (
      <>
        <span
          className="codicon codicon-server-process"
          style={{ fontSize: "12px" }}
        />
        Select Model
      </>
    )}
  </div>
);

interface ModelStepProps {
  usage: ModelUsage;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  onRefresh?: () => void;
  isLoadingProviders: boolean;
  filteredProviders: Provider[];
  providerNeedsAuth: (provider: Provider) => boolean;
  collapsedProviders: Set<string>;
  toggleProvider: (providerId: string) => void;
  currentProviderId?: string;
  currentModelId?: string;
  currentEffort?: EffortLevel;
  setSelectedModel: (model: any) => void;
  setStep: (step: "model" | "account") => void;
  onSelect: ProviderModelDrawerProps["onSelect"];
  onClose: () => void;
  onModelMouseEnter: (model: any, e: React.MouseEvent<HTMLDivElement>) => void;
  onModelMouseLeave: () => void;
}

type PickContext = Pick<
  ModelStepProps,
  "currentEffort" | "setSelectedModel" | "setStep" | "onSelect" | "onClose"
> & { needsAuth: boolean };

const pickModel = (
  provider: Provider,
  model: any,
  {
    needsAuth,
    currentEffort,
    setSelectedModel,
    setStep,
    onSelect,
    onClose,
  }: PickContext,
) => {
  const { base: baseId } = splitModelAndEffort(model.id);
  const availableEfforts = (provider.models as any[])
    .map((m: any) => splitModelAndEffort(m.id))
    .filter((parsed) => parsed.base === baseId && parsed.effort !== null)
    .map((parsed) => parsed.effort as EffortLevel);
  // Ưu tiên: effort hiện tại user đang chọn → DEFAULT_EFFORT → effort đầu tiên khả dụng
  const pickedEffort =
    currentEffort && availableEfforts.includes(currentEffort)
      ? currentEffort
      : availableEfforts.includes(DEFAULT_EFFORT)
        ? DEFAULT_EFFORT
        : EFFORT_LEVELS.find((lvl) => availableEfforts.includes(lvl));
  const finalModelId = pickedEffort ? `${baseId}-${pickedEffort}` : model.id;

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
      accountProviderId: provider.provider_id,
    });
    onClose();
  }
};

type ModelCardProps = PickContext &
  Pick<ModelStepProps, "onModelMouseEnter" | "onModelMouseLeave"> & {
    provider: Provider;
    model: any;
    isCurrentModel: boolean;
    showProvider?: boolean;
  };

const ModelCard: React.FC<ModelCardProps> = ({
  provider,
  model,
  isCurrentModel,
  showProvider,
  needsAuth,
  currentEffort,
  setSelectedModel,
  setStep,
  onSelect,
  onClose,
}) => {
  const [isHovered, setIsHovered] = useState(false);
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
        pickModel(provider, model, {
          needsAuth,
          currentEffort,
          setSelectedModel,
          setStep,
          onSelect,
          onClose,
        });
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = "var(--hover-bg)";
        setIsHovered(true);
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = "transparent";
        setIsHovered(false);
      }}
      style={{
        position: "relative",
        padding: "8px 12px",
        cursor: "pointer",
        borderRadius: "6px",
        display: "flex",
        flexDirection: "column",
        gap: "4px",
      }}
    >
      {isHovered && (
        <span
          style={{
            position: "absolute",
            left: 0,
            top: "10%",
            height: "80%",
            borderLeft: "2px solid var(--vscode-button-background, #0e639c)",
          }}
        />
      )}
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
          {splitModelAndEffort(model.id).base === model.id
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
                  if (baseName.endsWith(` ${s}`)) {
                    baseName = baseName.slice(0, -(s.length + 1));
                    break;
                  }
                }
                return baseName;
              })()}
        </span>
        {showProvider && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "10px",
              padding: "1px 6px",
              borderRadius: "4px",
              backgroundColor: "rgba(128, 128, 128, 0.12)",
              color: "var(--secondary-text)",
            }}
          >
            {getFaviconUrl(provider.website) !== "/favicon-fallback.png" &&
              getFaviconUrl(provider.website) && (
                <img
                  src={getFaviconUrl(provider.website)!}
                  alt=""
                  width={11}
                  height={11}
                />
              )}
            {provider.provider_name || provider.provider_id}
          </span>
        )}
        {isCurrentModel && (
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
              outline: "1px dashed #22c55e",
              outlineOffset: "-1px",
              textTransform: "uppercase",
              letterSpacing: "0.02em",
            }}
          >
            In use
          </span>
        )}
        {model.is_thinking && (
          <Brain size={12} style={{ color: "var(--secondary-text)" }} />
        )}
        {model.is_search && (
          <Search
            size={12}
            style={{
              color: "var(--secondary-text)",
            }}
          />
        )}
        {model.is_video_upload && (
          <Video size={12} style={{ color: "var(--secondary-text)" }} />
        )}
        {model.is_audio_upload && (
          <Volume2 size={12} style={{ color: "var(--secondary-text)" }} />
        )}
        {model.is_image_upload && (
          <Image size={12} style={{ color: "var(--secondary-text)" }} />
        )}
        {model.is_image_generator && (
          <ImagePlus size={12} style={{ color: "var(--secondary-text)" }} />
        )}
        {model.is_video_generator && (
          <Film size={12} style={{ color: "var(--secondary-text)" }} />
        )}
        {model.is_deep_research && (
          <SearchCheck size={12} style={{ color: "var(--secondary-text)" }} />
        )}
        {model.max_context_length != null && (
          <span
            style={{
              fontSize: "10.5px",
              color: "var(--secondary-text)",
              opacity: 0.7,
            }}
          >
            {formatContextLength(model.max_context_length)}
          </span>
        )}
        <span
          style={{
            marginLeft: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            flexShrink: 0,
          }}
        >
          {model.success_rate != null && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                fontSize: "11px",
                color: successColor,
                flexShrink: 0,
              }}
            >
              <Circle size={10} fill={successColor} color={successColor} />
              {model.success_rate.toFixed(1)}%
            </span>
          )}
        </span>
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
};

const MOST_USED_ID = "__most_used__";
const MOST_USED_LIMIT = 5;

const MostUsedSection: React.FC<
  Omit<
    ModelCardProps,
    "provider" | "model" | "isCurrentModel" | "needsAuth" | "showProvider"
  > &
    Pick<
      ModelStepProps,
      | "filteredProviders"
      | "providerNeedsAuth"
      | "collapsedProviders"
      | "toggleProvider"
      | "currentProviderId"
      | "currentModelId"
      | "usage"
    >
> = ({
  usage,
  filteredProviders,
  providerNeedsAuth,
  collapsedProviders,
  toggleProvider,
  currentProviderId,
  currentModelId,
  ...cardProps
}) => {
  const entries = new Map<
    string,
    { provider: Provider; model: any; count: number }
  >();
  filteredProviders.forEach((provider) =>
    provider.models.forEach((model: any) => {
      const base = splitModelAndEffort(model.id).base;
      const key = `${provider.provider_id}/${base}`;
      if (entries.has(key)) return;
      const count = [
        base,
        ...EFFORT_LEVELS.map((level) => `${base}-${level}`),
      ].reduce(
        (sum, id) => sum + (usage[`${provider.provider_id}/${id}`] ?? 0),
        0,
      );
      if (count > 0) entries.set(key, { provider, model, count });
    }),
  );
  const top = [...entries.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, MOST_USED_LIMIT);
  if (top.length === 0) return null;

  const isCollapsed = collapsedProviders.has(MOST_USED_ID);

  return (
    <div style={{ marginBottom: "16px" }}>
      <div
        onClick={() => toggleProvider(MOST_USED_ID)}
        style={{
          fontSize: "14px",
          fontWeight: 700,
          color: "var(--primary-text)",
          marginBottom: "8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          cursor: "pointer",
          userSelect: "none",
        }}
      >
        Most Used
        {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
      </div>
      {!isCollapsed &&
        top.map(([key, { provider, model }]) => (
          <ModelCard
            {...cardProps}
            key={key}
            provider={provider}
            model={model}
            showProvider
            needsAuth={providerNeedsAuth(provider)}
            isCurrentModel={
              provider.provider_id === currentProviderId &&
              !!currentModelId &&
              splitModelAndEffort(currentModelId).base ===
                splitModelAndEffort(model.id).base
            }
          />
        ))}
    </div>
  );
};

export const ModelStep: React.FC<ModelStepProps> = (props) => {
  const [activeFilter, setActiveFilter] = useState<{
    key: string;
    ids: string[];
  } | null>(null);
  const isActiveListed = props.filteredProviders.some((p) =>
    activeFilter?.ids.includes(p.provider_id),
  );
  return (
    <ModelStepView
      {...props}
      activeFilter={isActiveListed ? activeFilter : null}
      setActiveFilter={setActiveFilter}
    />
  );
};

const ModelStepView: React.FC<
  ModelStepProps & {
    activeFilter: { key: string; ids: string[] } | null;
    setActiveFilter: (filter: { key: string; ids: string[] } | null) => void;
  }
> = ({
  activeFilter,
  setActiveFilter,
  usage,
  searchQuery,
  setSearchQuery,
  onRefresh,
  isLoadingProviders,
  filteredProviders,
  providerNeedsAuth,
  collapsedProviders,
  toggleProvider,
  currentProviderId,
  currentModelId,
  currentEffort,
  setSelectedModel,
  setStep,
  onSelect,
  onClose,
  onModelMouseEnter: handleModelMouseEnter,
  onModelMouseLeave: handleModelMouseLeave,
}) => (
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
          placeholder="Search models or email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: "100%",
            padding: "8px 12px 8px 32px",
            fontSize: "13px",
            // ASSUMED: --input-bg trùng màu nền drawer nên dùng lớp phủ xám
            backgroundColor: "rgba(128, 128, 128, 0.12)",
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
            background: "rgba(128, 128, 128, 0.12)",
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
            e.currentTarget.style.backgroundColor = "rgba(128, 128, 128, 0.12)";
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

    {/* ASSUMED: Other chỉ hiện các provider bị tràn, bấm lại badge đang chọn thì bỏ filter */}
    <ProviderBadgeBar
      providers={filteredProviders}
      activeId={activeFilter?.key ?? null}
      onSelect={(filter) => {
        filter?.ids
          .filter((id) => collapsedProviders.has(id))
          .forEach(toggleProvider);
        setActiveFilter(filter);
      }}
    />

    <div
      className="custom-scrollbar"
      style={{ flex: 1, overflowY: "auto", padding: "12px" }}
    >
      {isLoadingProviders ? (
        <ModelListSkeleton />
      ) : (
        <>
          <MostUsedSection
            usage={usage}
            filteredProviders={filteredProviders.filter(
              (p) => !activeFilter || activeFilter.ids.includes(p.provider_id),
            )}
            providerNeedsAuth={providerNeedsAuth}
            collapsedProviders={collapsedProviders}
            toggleProvider={toggleProvider}
            currentProviderId={currentProviderId}
            currentModelId={currentModelId}
            currentEffort={currentEffort}
            setSelectedModel={setSelectedModel}
            setStep={setStep}
            onSelect={onSelect}
            onClose={onClose}
            onModelMouseEnter={handleModelMouseEnter}
            onModelMouseLeave={handleModelMouseLeave}
          />
          {filteredProviders
            .filter(
              (p) => !activeFilter || activeFilter.ids.includes(p.provider_id),
            )
            .map((provider) => {
            const hasModels = provider.models.length > 0;
            const needsAuth = providerNeedsAuth(provider);
            const isCollapsed = collapsedProviders.has(provider.provider_id);

            return (
              <div key={provider.provider_id} style={{ marginBottom: "16px" }}>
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
                            (e.target as HTMLImageElement).style.opacity = "0";
                          }}
                        />
                      </div>
                    );
                  })()}
                  {provider.provider_name || provider.provider_id}
                  {/* Models error badge */}
                  {provider.models_error &&
                    (() => {
                      const isNoAccountError = provider.models_error.startsWith(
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
                            color: isNoAccountError ? "#eab308" : "#ef4444",
                            maxWidth: "200px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <span style={{ fontSize: "9px", flexShrink: 0 }}>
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
                              color: isNoAccountError ? "#eab308" : "#ef4444",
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
                          .map((model: any) => (
                            <ModelCard
                              key={model.id}
                              provider={provider}
                              model={model}
                              isCurrentModel={isCurrentModelRow(model)}
                              needsAuth={needsAuth}
                              currentEffort={currentEffort}
                              setSelectedModel={setSelectedModel}
                              setStep={setStep}
                              onSelect={onSelect}
                              onClose={onClose}
                              onModelMouseEnter={handleModelMouseEnter}
                              onModelMouseLeave={handleModelMouseLeave}
                            />
                          ));
                      })()}
                  </>
                )}
              </div>
            );
          })}
        </>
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
);

interface AccountStepProps {
  accountSearchQuery: string;
  setAccountSearchQuery: (value: string) => void;
  sourceTabs?: React.ReactNode;
  effortBar?: React.ReactNode;
  isMcp?: boolean;
  isLoadingAccounts: boolean;
  providerAccounts: Account[];
  providers: Provider[];
  currentAccountId?: string;
  selectedModel: any;
  onSelect: ProviderModelDrawerProps["onSelect"];
  onClose: () => void;
  setTooltipAccount: React.Dispatch<
    React.SetStateAction<AccountTooltipState | null>
  >;
}

// ASSUMED: provider "mcp" (và "browser", loại đang dùng trong code) hiển thị tabbar source Chrome.
const isTabbedProvider = (provider: any) =>
  provider?.connection_type === "mcp" ||
  provider?.connection_type === "browser";

export const AccountStep: React.FC<AccountStepProps> = (props) => {
  const { chromiumProfileDir } = useSettings();
  const sources = useChromeSources(chromiumProfileDir);
  const [pickedPath, setPickedPath] = useState<string | null>(null);

  const provider = props.providers.find(
    (p: any) => p.provider_id === props.selectedModel?.provider_id,
  );
  const tabbed = isTabbedProvider(provider) && sources.length > 1;
  const activePath =
    pickedPath ??
    sources.find((s) => s.path === chromiumProfileDir)?.path ??
    sources[0]?.path;

  if ((provider as any)?.connection_type === "mcp") {
    return (
      <ProfileCard
        sourcePath={activePath}
        sourceLabel={sources.find((s) => s.path === activePath)?.label}
        isBuiltinSource={sources.find((s) => s.path === activePath)?.builtin}
        sourceTabs={
          <>
            {props.effortBar}
            {sources.length > 1 && (
              <div style={{ paddingTop: 8 }}>
                <ChromeSourceTabs
                  sources={sources}
                  activePath={activePath}
                  onChange={setPickedPath}
                />
              </div>
            )}
          </>
        }
        selectedModel={props.selectedModel}
        onSelect={props.onSelect}
        onClose={props.onClose}
      />
    );
  }

  // Account không có user_data_dir hiện ở mọi tab.
  const accounts =
    tabbed && activePath
      ? props.providerAccounts.filter(
          (a) =>
            !a.user_data_dir ||
            isInsideChromeSource(a.user_data_dir, activePath),
        )
      : props.providerAccounts;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
        backgroundColor: "var(--tertiary-bg)",
      }}
    >
      <div style={{ flex: 1, minHeight: 0 }}>
        <AccountStepBody
          {...props}
          providerAccounts={accounts}
          isMcp={(provider as any)?.connection_type === "mcp"}
          sourceTabs={
            tabbed ? (
              <div style={{ paddingTop: 8 }}>
                <ChromeSourceTabs
                  sources={sources}
                  activePath={activePath}
                  onChange={setPickedPath}
                />
              </div>
            ) : undefined
          }
        />
      </div>
    </div>
  );
};

const AccountStepBody: React.FC<AccountStepProps> = ({
  accountSearchQuery,
  setAccountSearchQuery,
  sourceTabs,
  effortBar,
  isMcp,
  isLoadingAccounts,
  providerAccounts,
  providers,
  currentAccountId,
  selectedModel,
  onSelect,
  onClose,
  setTooltipAccount,
}) => (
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
          backgroundColor: "rgba(128, 128, 128, 0.12)",
          border: "none",
          borderRadius: "8px",
          color: "var(--primary-text)",
          outline: "none",
          boxSizing: "border-box",
          height: "34px",
        }}
      />
    </div>

    {effortBar}
    {sourceTabs}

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
                    e.currentTarget.style.backgroundColor = "var(--hover-bg)";
                    setTooltipAccount({
                      account: flatAcc,
                      providerConfig: accProviderConfig,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "transparent";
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
                    {(acc.email?.[0] || acc.name?.[0] || "?").toUpperCase()}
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
                          const baseUri = (window as any).__zenImagesUri as
                            string | undefined;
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
                                backgroundColor: "rgba(128,128,128,0.1)",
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
                        <Activity size={11} style={{ color: "#22c55e" }} />
                        {(acc.period_requests ?? 0).toLocaleString()} msg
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
                          const resetDate = new Date(acc.reset_usage_at);
                          if (isNaN(resetDate.getTime())) return null;
                          const diffMs = resetDate.getTime() - Date.now();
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
                              <Clock size={10} style={{ flexShrink: 0 }} />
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
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            gap: "12px",
            textAlign: "center",
            color: "var(--secondary-text)",
          }}
        >
          <Users size={40} style={{ opacity: 0.3 }} />
          <p style={{ fontSize: "13px", fontWeight: 500, margin: 0 }}>
            {isMcp
              ? "No profile available for this provider."
              : "No accounts available for this provider."}
          </p>
        </div>
      )}
    </div>
  </div>
);
