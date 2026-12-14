/**
 * ------------------------------------------------------------------
 * MarketplacePanel
 * ------------------------------------------------------------------
 * Marketplace với 2 tab: SKILL, MCP. Bao gồm luôn SkillPanel
 * (SKILL tab), SkillSearchBar và SkillGroupDrawer để tránh vòng import.
 * Shared state UIs nằm ở ./components/shared/StateViews.
 * ------------------------------------------------------------------
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { PANEL_ENTER, FADE_UP } from "@/shared/motion/motion.presets";
import { Archive, Search, Sparkles, Plug } from "lucide-react";
import {
  SETTINGS_CSS,
  accentVars,
} from "@/features/setting/components/shared/settings_components";
import { useSkillMarketplace } from "./hooks/useSkillMarketplace";
import {
  useSkillWorkspaceState,
  DEFAULT_GROUP_NAME,
} from "./hooks/useSkillWorkspaceState";
import { SkillList } from "./components/Skill/SkillList/SkillList";
import {
  SkillDetail,
  SkillDetailSkeleton,
} from "./components/Skill/SkillDetail/SkillDetail";

import { MCPPanel } from "./components/MCPPanel";
import { ErrorState } from "./components/shared/StateViews";
import {
  SkillGroupDrawer,
  type DrawerGroup,
  type DrawerSkill,
} from "./components/Skill/SkillGroupDrawer";
import { buildSkillPreview } from "./utils/skill_preview.util";
import type { SkillSummary } from "./types/skill.types";
import { extensionService } from "@/shared/platform/extension.service";
import { CustomSkill, CUSTOM_SKILL_PREFIX } from "./components/CustomSkill";
import { SourceBadges, type McpSource } from "./components/CustomMcp";


/* ==================================================================
 * SkillSearchBar — thanh tìm kiếm skill (style đồng bộ với searchbar
 * trong account panel).
 * ================================================================== */

interface SkillSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  /** Nội dung bên phải searchbar — thường là các button action. */
  rightSlot?: React.ReactNode;
}

/**
 * Thanh tìm kiếm skill — style đồng bộ với searchbar trong account panel
 * (background var(--input-bg), height 34px, border-radius 8px, icon trái).
 */
function SkillSearchBar({
  value,
  onChange,
  onClear,
  rightSlot,
}: SkillSearchBarProps) {
  return (
    <div style={{ padding: "12px 16px 12px", flexShrink: 0 }}>
      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1 }}>
          <input
            type="text"
            placeholder="Search skills..."
            value={value}
            onChange={(e) => onChange(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 32px 8px 32px",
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
          <Search
            style={{
              width: "14px",
              height: "14px",
              position: "absolute",
              left: "10px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--secondary-text)",
              pointerEvents: "none",
            }}
          />
          {value && (
            <button
              type="button"
              onClick={onClear}
              title="Clear search"
              style={{
                position: "absolute",
                right: "8px",
                top: "50%",
                transform: "translateY(-50%)",
                padding: "2px",
                border: "none",
                backgroundColor: "transparent",
                color: "var(--secondary-text)",
                cursor: "pointer",
                fontSize: "14px",
                display: "flex",
                alignItems: "center",
                lineHeight: 1,
              }}
            >
              ×
            </button>
          )}
        </div>
        {rightSlot}
      </div>
    </div>
  );
}

/* ==================================================================
 * SkillPanel — entry của SKILL tab. Workspace state (groups/toggles)
 * được lift lên đây và dùng cho SkillGroupDrawer.
 * ================================================================== */


const iconButtonStyle: React.CSSProperties = {
  width: "34px",
  height: "34px",
  boxSizing: "border-box",
  borderRadius: "8px",
  backgroundColor: "var(--input-bg)",
  border: "none",
  color: "var(--secondary-text)",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

/**
 * Entry của SKILL tab — danh sách Browse, nút Archive mở SkillGroupDrawer
 * để quản lý skill đã cài, cùng state từ useSkillMarketplace
 * và useSkillWorkspaceState.
 */
export function SkillPanel() {
  const {
    skills,
    loading,
    error,
    searchQuery,
    setSearchQuery,
    searchLoading,
    selectedSkill,
    detailLoading,
    detailError,
    installedSkills,
    installedSlugs,
    reloadInstalled,
    loadLeaderboard,
    handleSkillClick,
    handleBack,
    handleClearSearch,
    handleInstall,
    handleUninstall,
    handleToggleInstall,
  } = useSkillMarketplace();

  const workspaceState = useSkillWorkspaceState();
  const [source, setSource] = useState<McpSource>("community");


  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingInstallSkill, setPendingInstallSkill] =
    useState<SkillSummary | null>(null);

  const openInstallDrawer = (skill: SkillSummary) => {
    setPendingInstallSkill(skill);
    setDrawerOpen(true);
  };

  const openGroupManagerDrawer = () => {
    setPendingInstallSkill(null);
    setDrawerOpen(true);
  };

  const handleConfirmInstall = async (groupName: string) => {
    if (!pendingInstallSkill) return;
    await handleInstall(pendingInstallSkill);
    if (groupName !== DEFAULT_GROUP_NAME && pendingInstallSkill.slug) {
      workspaceState.assignSkillToGroup(pendingInstallSkill.slug, groupName);
    }
    setDrawerOpen(false);
    setPendingInstallSkill(null);
  };

  if (source === "custom" && !selectedSkill && !detailLoading) {
    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <SourceBadges value={source} onChange={setSource} />
        <CustomSkill
          items={installedSkills.filter((s) =>
            (s.slug ?? "").startsWith(CUSTOM_SKILL_PREFIX),
          )}
          onChanged={reloadInstalled}
        />
      </div>
    );
  }

  if (detailLoading) {
    return <SkillDetailSkeleton />;
  }

  if (detailError) {
    return (
      <ErrorState
        message={detailError}
        onRetry={handleBack}
        retryLabel="Back to skills"
      />
    );
  }

  if (selectedSkill) {
    return (
      <SkillDetail
        skill={selectedSkill}
        installed={
          !!selectedSkill.slug && installedSlugs.has(selectedSkill.slug)
        }
        onBack={handleBack}
        onToggleInstall={handleToggleInstall}
      />
    );
  }


  // Drawer group list — "Others" ở đầu (group mặc định), kèm skill đã cài + preview.
  const drawerSkillMap = new Map<string, DrawerSkill>();
  for (const s of installedSkills) {
    const key = s.slug || s.name;
    if (!key) continue;
    drawerSkillMap.set(key, {
      slug: key,
      name: s.name || key,
      author: s.author,
      preview: buildSkillPreview({
        content: "content" in s ? s.content : undefined,
        description: s.description,
      }),
    });
  }
  const assignedSlugs = new Set(
    workspaceState.state.groups.flatMap((g) => g.slugs),
  );
  const drawerGroups: DrawerGroup[] = [
    {
      name: DEFAULT_GROUP_NAME,
      skills: Array.from(drawerSkillMap.values()).filter(
        (s) => !assignedSlugs.has(s.slug),
      ),
    },
    ...workspaceState.state.groups.map((g) => ({
      name: g.name,
      icon: g.icon,
      color: g.color,
      description: g.description,
      skills: g.slugs.flatMap((slug) => {
        const s = drawerSkillMap.get(slug);
        return s ? [s] : [];
      }),
    })),
  ];

  const rightSlot = (
    <button
      type="button"
      onClick={openGroupManagerDrawer}
      title="Manage installed skills"
      style={iconButtonStyle}
    >
      <Archive size={16} />
    </button>
  );

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <SourceBadges value={source} onChange={setSource} />
      <SkillSearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        onClear={handleClearSearch}
        rightSlot={rightSlot}
      />
      <SkillList
        skills={skills}
        loading={loading}
        searchLoading={searchLoading}
        error={error}
        searchQuery={searchQuery}
        installedSlugs={installedSlugs}
        onRetry={loadLeaderboard}
        onSkillClick={handleSkillClick}
        onInstallClick={openInstallDrawer}
        onUninstall={(skill) => handleUninstall(skill.slug)}
      />

      <SkillGroupDrawer
        isOpen={drawerOpen}
        skill={pendingInstallSkill}
        groups={drawerGroups}
        onClose={() => {
          setDrawerOpen(false);
          setPendingInstallSkill(null);
        }}
        onConfirmInstall={handleConfirmInstall}
        onCreateGroup={(name, meta) =>
          workspaceState.addGroup(name, meta?.icon, {
            color: meta?.color,
            description: meta?.description,
          })
        }
        onUpdateGroup={workspaceState.updateGroup}
        onDeleteGroup={(name) => workspaceState.removeGroup(name)}
        onMoveSkill={workspaceState.assignSkillToGroup}
        onOpenSkillFolder={(slug) =>
          extensionService.postMessage({ command: "openSkillFolder", slug })
        }
        onOpenSkill={(slug) => {
          setDrawerOpen(false);
          handleSkillClick({ slug } as SkillSummary);
        }}
        onDeleteSkill={async (slug) => {
          await handleUninstall(slug);
          workspaceState.assignSkillToGroup(slug, DEFAULT_GROUP_NAME);
        }}
      />
    </div>
  );
}

/* ==================================================================
 * MarketplacePanel — panel chính với 2 tab SKILL / MCP.
 * ================================================================== */

interface MarketplacePanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const TABS: Array<{
  id: string;
  label: string;
  icon: React.ElementType;
  accent: string;
}> = [
  { id: "SKILL", label: "Skill", icon: Sparkles, accent: "#f59e0b" },
  { id: "MCP", label: "MCP", icon: Plug, accent: "#34d399" },
];

const MarketplacePanel: React.FC<MarketplacePanelProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState("SKILL");

  if (!isOpen) return null;

  const accent = (TABS.find((t) => t.id === activeTab) ?? TABS[0]).accent;

  return (
    <motion.div
      {...PANEL_ENTER}
      style={{
        ...accentVars(accent),
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100%",
        height: "100%",
        backgroundColor: "var(--secondary-bg)",
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "16px 16px 7px",
          flexShrink: 0,
          backgroundColor: "var(--tertiary-bg)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "3px",
                minWidth: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: "16px",
                    color: "var(--primary-text)",
                    letterSpacing: "0.01em",
                  }}
                >
                  {activeTab === "SKILL" ? "Skill Marketplace" : "MCP Marketplace"}
                </span>
                <div className="mp-toggle" role="tablist">
                  {TABS.map(({ id, label, icon: Icon, accent: tabAccent }) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === id}
                      className={`mp-toggle-item${activeTab === id ? " active" : ""}`}
                      style={{ ["--tab-accent" as string]: tabAccent }}
                      onClick={() => setActiveTab(id)}
                    >
                      {activeTab === id && (
                        <motion.span
                          layoutId="mp-toggle-pill"
                          className="mp-toggle-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        />
                      )}
                      <span className="mp-toggle-content">
                        <Icon size={14} />
                        {label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    color: "var(--secondary-text)",
                    opacity: 0.7,
                    lineHeight: 1.4,
                  }}
                >
                  {activeTab === "SKILL"
                    ? "Browse, install and manage skills to extend what your AI agent can do"
                    : "Browse, install and connect MCP servers to give your AI agent new tools"}
                </p>
            </div>
          </div>
          <button
            type="button"
            className="mp-close-btn"
            onClick={onClose}
            title="Close Marketplace"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>

      <style>
        {`
          ${SETTINGS_CSS}
          .mp-close-btn{padding:5px;border-radius:6px;flex-shrink:0;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;background:rgba(128,128,128,.1);color:var(--secondary-text);transition:background .15s ease,color .15s ease}
          .mp-close-btn:hover{background:color-mix(in srgb,var(--vscode-errorForeground,#ef4444) 16%,transparent);color:var(--vscode-errorForeground,#ef4444)}
          .mp-toggle{display:inline-flex;padding:0;gap:0;border-radius:8px;overflow:hidden;background:rgba(128,128,128,.1)}
          .mp-toggle-item{position:relative;display:flex;align-items:center;justify-content:center;min-width:72px;padding:6px 14px;border:none;border-radius:0;cursor:pointer;font-size:12px;font-weight:600;background:transparent;color:var(--secondary-text);transition:color .15s ease}
          .mp-toggle-item:first-child{border-radius:8px 0 0 8px}
          .mp-toggle-item:last-child{border-radius:0 8px 8px 0}
          .mp-toggle-item:hover:not(.active){color:var(--primary-text)}
          .mp-toggle-item.active{color:var(--tab-accent)}
          .mp-toggle-pill{position:absolute;inset:0;border-radius:inherit;background:color-mix(in srgb,var(--tab-accent) 16%,transparent)}
          .mp-toggle-content{position:relative;display:flex;align-items:center;gap:6px;z-index:1}
        `}
      </style>

      {/* Content */}
      <div
        style={{
          flex: 1,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <motion.div
          key={activeTab}
          {...FADE_UP}
          style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
        >
          {activeTab === "SKILL" && <SkillPanel />}
          {activeTab === "MCP" && <MCPPanel />}
        </motion.div>
      </div>
    </motion.div>
  );
};

export default MarketplacePanel;

/* Re-export state UIs để code cũ import từ "./index" vẫn hoạt động. */
export {
  SkeletonLine,
  ErrorState,
  EmptyState,
  EmptyInstalledState,
  NoResultsState,
} from "./components/shared/StateViews";