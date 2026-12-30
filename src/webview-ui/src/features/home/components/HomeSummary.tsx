import React, { useEffect, useState } from "react";
import type { ConversationItem } from "@/features/history/history.exports";
import { useAIWeb2API } from "../hooks/useAIWeb2API";
import { getFaviconUrlSync } from "@/features/history/components/HistoryCard";

interface HomeSummaryProps {
  imagesUri?: string;
  todayTokens: number;
  todayRequests: number;
  conversations: ConversationItem[];
  isLoading: boolean;
  onLoadConversation: (
    conversationId: string,
    tabId: number,
    folderPath: string | null,
  ) => void;
  onViewAll?: () => void;
  children?: React.ReactNode;
  providerFavicons?: Record<string, string>;
}

const SLOGANS = [
  "What are we building?",
  "Ready to ship something?",
  "Which bug dies today?",
  "What’s the next idea?",
  "Let’s write some code.",
];

const muted = "var(--vscode-descriptionForeground, #888)";
const green = "var(--vscode-testing-iconPassed, #3fb950)";
const divider = "1px solid var(--vscode-widget-border, rgba(255,255,255,.1))";

const linkStyle: React.CSSProperties = {
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
  font: "inherit",
  color: "inherit",
};

const getTime = (c: ConversationItem) =>
  c.lastModified || c.timestamp || c.createdAt || 0;

const formatAgo = (ts: number): string => {
  const minutes = Math.floor((Date.now() - ts) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
};

const formatCompact = (value: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  })
    .format(value)
    .toLowerCase();

const TypingSlogan: React.FC = () => {
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const slogan = SLOGANS[index];

  useEffect(() => {
    const typed = !deleting && length === slogan.length;
    const timer = setTimeout(
      () => {
        if (typed) setDeleting(true);
        else if (deleting && length === 0) {
          setDeleting(false);
          setIndex((i) => (i + 1) % SLOGANS.length);
        } else setLength((n) => n + (deleting ? -1 : 1));
      },
      typed ? 3000 : deleting ? 30 : 65,
    );
    return () => clearTimeout(timer);
  }, [length, deleting, slogan]);

  return (
    <span aria-label={slogan}>
      <style>{`@keyframes zen-caret { 50% { opacity: 0; } }`}</style>
      <span aria-hidden="true">{slogan.slice(0, length)}</span>
      <span
        aria-hidden="true"
        style={{
          display: "inline-block",
          width: "2px",
          height: "1em",
          marginLeft: "2px",
          verticalAlign: "-2px",
          backgroundColor: green,
          animation: "zen-caret 1s step-end infinite",
        }}
      />
    </span>
  );
};

const HomeSummary: React.FC<HomeSummaryProps> = ({
  imagesUri,
  todayTokens,
  todayRequests,
  conversations,
  isLoading,
  onLoadConversation,
  onViewAll,
  children,
  providerFavicons,
}) => {
  const { state, pending, error, kill, refresh } = useAIWeb2API("");
  const running = state?.running;
  const [failedFavicon, setFailedFavicon] = useState<string | null>(null);


  useEffect(() => {
    if (!running) return;
    window.dispatchEvent(
      new CustomEvent("aiweb2api-url", {
        detail: `http://localhost:${running.port}`,
      }),
    );
  }, [running?.port]);

  useEffect(() => {
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  const latestList = conversations
    .filter((item) => !!item.modelId)
    .sort((a, b) => getTime(b) - getTime(a))
    .slice(0, 3);
  const version = (window as any).__zenVersion as string | undefined;

  return (
    <div style={{ width: "100%", textAlign: "left" }}>
      <style>{`
        .zen-latest-card {
          display: block; width: calc(100% + 16px); margin: 0 -8px; padding: 8px;
          border: none; border-radius: 8px; background: transparent;
          font: inherit; color: inherit; text-align: left; cursor: pointer;
        }
        .zen-latest-card:hover,
        .zen-latest-card:focus-visible {
          background: var(--vscode-list-hoverBackground, rgba(128,128,128,.14));
        }
      `}</style>
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <img
          src={`${imagesUri}/icon.png`}
          alt="Zen Logo"
          style={{ width: "48px", height: "48px", objectFit: "contain" }}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <h1 style={{ fontSize: "22px", lineHeight: "24px", margin: 0 }}>
              Zen
            </h1>
            {version && (
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "1px 6px",
                  borderRadius: "4px",
                  backgroundColor: "rgba(128, 128, 128, 0.14)",
                  color: muted,
                }}
              >
                v{version.replace(/^v/, "")}
              </span>
            )}
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              columnGap: "10px",
              marginTop: "4px",
              fontSize: "12.5px",
              color: muted,
            }}
          >
            <span
              style={{ display: "flex", alignItems: "center", gap: "6px" }}
            >
              <span
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  backgroundColor: running ? green : muted,
                }}
              />
              AIWeb2API{running ? `:${running.port}` : " offline"}
            </span>
            {running && (
              <button
                type="button"
                disabled={!!pending}
                onClick={kill}
                style={{
                  ...linkStyle,
                  textDecoration: "underline",
                  opacity: pending ? 0.4 : 1,
                }}
              >
                Click to turn off
              </button>
            )}
            {error && (
              <span style={{ color: "var(--vscode-errorForeground, #f85149)" }}>
                {error}
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        style={{
          borderTop: divider,
          marginTop: "14px",
          padding: "14px 0",
          fontSize: "24px",
          lineHeight: "32px",
          minHeight: "32px",
        }}
      >
        <TypingSlogan />
      </div>

      {!isLoading && (
        <div style={{ borderTop: divider, padding: "10px 0 14px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "12.5px",
              color: muted,
              marginBottom: "10px",
            }}
          >
            <button
              type="button"
              title="View all"
              onClick={onViewAll}
              style={linkStyle}
            >
              Latest session
            </button>
            {latestList[0] && <span>{formatAgo(getTime(latestList[0]))}</span>}
          </div>
          {latestList.length > 0 ? (
            latestList.map((latest) => {
              const providerId = latest.providerId || latest.provider;
              const favicon = providerId
                ? providerFavicons?.[providerId] || getFaviconUrlSync(providerId)
                : null;
              return (
            <button
              key={latest.id}
              type="button"
              onClick={() =>
                onLoadConversation(latest.id, latest.tabId, latest.folderPath)
              }
              className="zen-latest-card"
            >
              <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span
                    style={{
                      flexShrink: 0,
                      color: muted,
                      width: "34px",
                      height: "34px",
                      borderRadius: "8px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background:
                        "color-mix(in srgb, var(--primary-text, #ccc) 7%, transparent)",
                      border:
                        "1px solid color-mix(in srgb, var(--border-color, #3e3e42) 60%, transparent)",
                      fontSize: "13px",
                      fontWeight: 700,
                      overflow: "hidden",
                    }}
                  >
                    {favicon && failedFavicon !== favicon ? (
                      <img
                        src={favicon}
                        alt=""
                        style={{ width: "18px", height: "18px", borderRadius: "3px" }}
                        onError={() => setFailedFavicon(favicon)}
                      />
                    ) : (
                      (providerId || "?").charAt(0).toUpperCase()
                    )}
                  </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                <span
                  style={{
                    display: "block",
                    fontSize: "14px",
                    fontWeight: 600,
                  }}
                >
                  {latest.title || latest.preview || "Untitled"}
                </span>
                {/* DELIBERATE-SIMPLIFICATION: chưa cộng msg/token của sub-agent như HistoryCard */}
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginTop: "4px",
                    fontSize: "12px",
                    color: muted,
                    whiteSpace: "nowrap",
                  }}
                >
                  <span
                    style={{
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {[providerId, latest.modelId].filter(Boolean).join("/")}
                  </span>
                  <span>· {latest.messageCount ?? 0} msgs</span>
                  <span>
                    · {formatCompact(latest.totalTokenUsage ?? 0)} tokens
                  </span>
                </span>
                </span>
              </span>
            </button>
              );
            })
          ) : (
            <div style={{ fontSize: "12px", color: muted }}>No recent chats</div>
          )}
        </div>
      )}

      <div
        style={{
          borderTop: divider,
          paddingTop: "10px",
          fontSize: "13px",
          color: muted,
        }}
      >
        Today: {todayRequests.toLocaleString("en-US")} messages,{" "}
        {todayTokens.toLocaleString("en-US")} tokens
      </div>
      {children}
    </div>
  );
};

export default HomeSummary;