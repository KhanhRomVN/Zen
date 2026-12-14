/**
 * ------------------------------------------------------------------
 * SettingsPanel
 * ------------------------------------------------------------------
 * Panel cài đặt của Zen: General, Feature, About.
 * Header phẳng, tab dạng pill đơn giản, nội dung fade-in khi đổi tab.
 * ------------------------------------------------------------------
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { PANEL_ENTER, FADE_UP } from "@/shared/motion/motion.presets";
import {
  SlidersHorizontal,
  Info,
  X,
  FolderOpen,
} from "lucide-react";
import GeneralSettings from "./components/General";
import ChromeSettings from "./components/Chrome";

import AboutSettings from "./components/About";
import { SETTINGS_CSS, accentVars } from "./components/shared/settings_components";

const TABS: Array<{
  id: string;
  label: string;
  icon: React.ElementType;
  accent: string;
}> = [
  { id: "General", label: "General", icon: SlidersHorizontal, accent: "#4c9dfb" },
  { id: "Chrome", label: "Chrome", icon: FolderOpen, accent: "#34d399" },

  { id: "About", label: "About", icon: Info, accent: "#a78bfa" },
];

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState("General");

  if (!isOpen) return null;

  const accent = (TABS.find((t) => t.id === activeTab) ?? TABS[0]).accent;

  return (
    <motion.div
      {...PANEL_ENTER}
      style={{
        ...accentVars(accent),
        position: "absolute",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--secondary-bg)",
      }}
    >
      <div
        style={{
          flexShrink: 0,
          padding: "14px 16px 6px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span
              style={{
                fontSize: "15px",
                fontWeight: 700,
                color: "var(--primary-text)",
              }}
            >
              Settings
            </span>
            <span
              style={{
                fontSize: "12.5px",
                color: "var(--secondary-text)",
                opacity: 0.75,
              }}
            >
              Configure Zen extension settings
            </span>
          </div>
          <button
            type="button"
            className="zs-icon-btn"
            onClick={onClose}
            title="Close Settings"
          >
            <X size={15} />
          </button>
        </div>

        <div className="zs-tabs" role="tablist">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              className={`zs-tab${activeTab === id ? " active" : ""}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "16px 16px 28px" }}>
        <motion.div
          key={activeTab}
          {...FADE_UP}
          style={{ maxWidth: "720px", margin: "0 auto" }}
        >
          {activeTab === "General" && <GeneralSettings />}
          {activeTab === "Chrome" && <ChromeSettings />}

          {activeTab === "About" && <AboutSettings />}
        </motion.div>
      </div>

      <style>
        {`
          ${SETTINGS_CSS}
          .language-dropdown-content > div {
            max-height: 180px !important;
          }
          .dropdown-searchbar {
            width: 100%;
            box-sizing: border-box;
            background-color: var(--input-bg);
            border-bottom: 1px solid var(--border-color);
          }
        `}
      </style>
    </motion.div>
  );
};

export default SettingsPanel;