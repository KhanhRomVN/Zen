/**
 * ------------------------------------------------------------------
 * HomeBanner
 * ------------------------------------------------------------------
 * Danh sách thông báo gọn cho Home: backend chưa chạy, có bản cập nhật
 * Zen / AIWeb2API, chưa có account.
 * ------------------------------------------------------------------
 */

import React, { useEffect } from "react";
import {
  UpdateInfo,
  useBackendConnection,
  isOutdated,
} from "@/context/BackendConnectionContext";
import { useAIWeb2API } from "../hooks/useAIWeb2API";

interface HomeBannerProps {
  isConnected: boolean;
  zenUpdateInfo: UpdateInfo | null;
  apiUpdateInfo: UpdateInfo | null;
  totalAccounts: number;
  accountsLoaded: boolean;
  onOpenAccounts?: () => void;
}

interface BannerProps {
  variant: "error" | "warning" | "info" | "success";
  icon?: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
}

const styles = `
  .zen-banner-label {
    margin: 10px 0 6px; font-size: 12.5px; font-weight: 600; text-align: left;
    color: var(--vscode-descriptionForeground, #888);
  }
  .zen-banner-action:disabled { cursor: progress; opacity: .6; }
  .zen-banner-spinner {
    display: inline-block; width: 10px; height: 10px; margin-right: 6px;
    vertical-align: -1px; border-radius: 50%;
    border: 2px solid currentColor; border-top-color: transparent;
    animation: zen-banner-spin .8s linear infinite;
  }
  @keyframes zen-banner-spin { to { transform: rotate(360deg); } }
  .zen-banner-stack {
    margin-bottom: 8px;
    width: 100%; overflow: hidden; border-radius: 12px;
    border: 1px solid var(--vscode-widget-border, rgba(255,255,255,.08));
    background: var(--vscode-editor-background, #1e1e1e);
  }
  .zen-banner {
    display: flex; align-items: center; gap: 12px; width: 100%;
    padding: 10px 12px; box-sizing: border-box; text-align: left;
  }
  .zen-banner + .zen-banner {
    border-top: 1px solid var(--vscode-widget-border, rgba(255,255,255,.08));
  }
  .zen-banner-body { flex: 1; min-width: 0; }
  .zen-banner-title { font-size: 13px; font-weight: 600; }
  .zen-banner--error .zen-banner-title { color: var(--vscode-errorForeground, #f48771); }
  .zen-banner--warning .zen-banner-title { color: var(--vscode-editorWarning-foreground, #e2a960); }
  .zen-banner--info .zen-banner-title { color: var(--vscode-textLink-foreground, #3b82f6); }
  .zen-banner--success .zen-banner-title { color: var(--vscode-testing-iconPassed, #22c55e); }
  .zen-banner-text {
    margin: 2px 0 0; font-size: 12px;
    color: var(--vscode-descriptionForeground, #8b95a8);
  }
  .zen-banner-action {
    flex: none; cursor: pointer; border: none; border-radius: 8px;
    padding: 7px 14px; font-family: inherit; font-size: 12px; font-weight: 500;
    text-decoration: none; color: var(--vscode-foreground, #e8ecf4);
    background: rgba(128,128,128,.14);
  }
  .zen-banner-action:hover { background: rgba(128,128,128,.26); color: var(--vscode-foreground, #e8ecf4); }
  .zen-banner-action:focus-visible { outline: 2px solid var(--vscode-focusBorder, #3b82f6); outline-offset: 2px; }
`;

const homeStyles = `
  .zen-home-notices {
    margin-top: 14px; padding-top: 4px;
    border-top: 1px solid var(--vscode-widget-border, rgba(255,255,255,.1));
  }
  .zen-home-notices .zen-banner { position: relative; padding: 8px 0 8px 16px; }
  .zen-home-notices .zen-banner + .zen-banner { border-top: none; }
  .zen-home-notices .zen-banner::before {
    content: ""; position: absolute; left: 0; top: 11px; bottom: 11px;
    width: 2px; border-radius: 2px; background: var(--tone);
  }
  .zen-home-notices .zen-banner--error { --tone: var(--vscode-errorForeground, #f48771); }
  .zen-home-notices .zen-banner--warning { --tone: var(--vscode-editorWarning-foreground, #e2a960); }
  .zen-home-notices .zen-banner--info { --tone: var(--vscode-textLink-foreground, #3b82f6); }
  .zen-home-notices .zen-banner--success { --tone: var(--vscode-testing-iconPassed, #22c55e); }
  .zen-home-notices .zen-banner-action {
    padding: 4px 0; background: none; border-radius: 2px; color: var(--tone);
  }
  .zen-home-notices .zen-banner-action::after {
    content: " →"; display: inline-block; transition: transform .15s ease;
  }
  .zen-home-notices .zen-banner-action:hover { background: none; color: var(--tone); text-decoration: underline; }
`;

const AccountIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <line x1="19" y1="8" x2="19" y2="14" />
    <line x1="22" y1="11" x2="16" y2="11" />
  </svg>
);

const ActionLink: React.FC<{ href: string; children: React.ReactNode }> = ({
  href,
  children,
}) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="zen-banner-action"
  >
    {children}
  </a>
);

const Banner: React.FC<BannerProps> = ({
  variant,
  title,
  children,
  action,
}) => (
  <div
    className={`zen-banner zen-banner--${variant}`}
    role={variant === "error" ? "alert" : "status"}
  >
    <div className="zen-banner-body">
      <div className="zen-banner-title">{title}</div>
      <p className="zen-banner-text">{children}</p>
    </div>
    {action}
  </div>
);

const HomeBanner: React.FC<HomeBannerProps> = ({
  isConnected,
  zenUpdateInfo,
  apiUpdateInfo,
  totalAccounts,
  accountsLoaded,
  onOpenAccounts,
}) => {
  const showNoAccount = isConnected && accountsLoaded && totalAccounts === 0;
  const { apiUrl } = useBackendConnection();
  const { state, refresh } = useAIWeb2API(apiUrl);
  useEffect(() => {
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);
  const hasLocalUpdate = !!(
    state?.running?.version &&
    state.latest &&
    isOutdated(state.running.version, state.latest)
  );
  const showUpdate = !!apiUpdateInfo || hasLocalUpdate;
  const isOffline = !state?.running && (!isConnected || !!state);
  if (!isOffline && !zenUpdateInfo && !showUpdate && !showNoAccount) {
    return null;
  }

  return (
    <>
      <style>{styles + homeStyles}</style>
      <div className="zen-home-notices">
        {isOffline && (
          <Banner
            variant="error"
            title="AIWeb2API isn’t running"
            action={
              <ActionLink href="https://github.com/KhanhRomVN/AIWeb2API/releases/latest">
                Download
              </ActionLink>
            }
          >
            Download and run it yourself to send messages
          </Banner>
        )}

        {zenUpdateInfo && (
          <Banner
            variant="warning"
            title="Zen is out of date"
            action={
              <ActionLink href="https://github.com/KhanhRomVN/Zen/releases/latest">
                Update
              </ActionLink>
            }
          >
            A newer version is available
          </Banner>
        )}

        {showUpdate && (
          <Banner
            variant="warning"
            title="AIWeb2API is out of date"
            action={
              <ActionLink href="https://github.com/KhanhRomVN/AIWeb2API/releases/latest">
                Update
              </ActionLink>
            }
          >
            A newer version is available
          </Banner>
        )}

        {showNoAccount && (
          <Banner
            variant="info"
            title="No account yet"
            action={
              onOpenAccounts && (
                <button
                  type="button"
                  className="zen-banner-action"
                  onClick={onOpenAccounts}
                >
                  Add account
                </button>
              )
            }
          >
            Add a provider account to start chatting
          </Banner>
        )}
      </div>
    </>
  );
};

export { Banner, styles as bannerStyles, AccountIcon as BannerAccountIcon };
export default HomeBanner;