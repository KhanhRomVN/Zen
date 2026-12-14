/**
 * ------------------------------------------------------------------
 * GeneralSettings
 * ------------------------------------------------------------------
 * Tab General: danh sách dòng cài đặt (nhãn + mô tả bên trái, control
 * bên phải) chia nhóm bằng đường kẻ, cùng ngôn ngữ thiết kế với tabbar.
 * ------------------------------------------------------------------
 */

import React, { useEffect, useState } from "react";
import {
  Server,
  Languages,
  Bot,

  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "@/shared/components/ui/Dropdown";
import { LANGUAGES } from "./LanguageSelector";
import { Chevron, StatusChip, accentVars } from "./shared/settings_components";

const BLUE = "#4c9dfb";
const VIOLET = "#c084fc";

const GENERAL_CSS = `
.zg-group{display:flex;flex-direction:column}
.zg-group-head{display:flex;align-items:center;gap:8px;padding-bottom:8px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--zs-accent)}
.zg-rows{display:flex;flex-direction:column;border-top:1px solid color-mix(in srgb,var(--primary-text) 12%,transparent)}
.zg-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid color-mix(in srgb,var(--primary-text) 8%,transparent)}
.zg-row.col{flex-direction:column;align-items:stretch;gap:10px}
.zg-text{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.zg-title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;color:var(--primary-text)}
.zg-title svg{color:var(--secondary-text);flex-shrink:0}
.zg-control{width:200px;flex-shrink:0}
`;

interface RowProps {
  icon: React.ReactNode;
  title: string;
  hint: string;
  stacked?: boolean;
  children: React.ReactNode;
}

const Row: React.FC<RowProps> = ({ icon, title, hint, stacked, children }) => (
  <div className={`zg-row${stacked ? " col" : ""}`}>
    <div className="zg-text">
      <span className="zg-title">
        {icon}
        {title}
      </span>
      <span className="zs-hint">{hint}</span>
    </div>
    <div className={stacked ? undefined : "zg-control"}>{children}</div>
  </div>
);

const Group: React.FC<{
  accent: string;
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}> = ({ accent, icon, label, children }) => (
  <section className="zg-group" style={accentVars(accent)}>
    <div className="zg-group-head">
      {icon}
      {label}
    </div>
    <div className="zg-rows">{children}</div>
  </section>
);

interface LanguageDropdownProps {
  flag: string;
  label: string;
  onSelect: (code: string, name: string) => void;
}

const LanguageDropdown: React.FC<LanguageDropdownProps> = ({
  flag,
  label,
  onSelect,
}) => (
  <Dropdown
    align="end"
    side="bottom"
    sideOffset={6}
    searchable
    className="zs-dd"
    minWidth="trigger"
  >
    <DropdownTrigger asChild>
      <button type="button" className="zs-input zs-select">
        <span className="zs-select-value">
          <span>{flag}</span>
          <span>{label}</span>
        </span>
        <Chevron />
      </button>
    </DropdownTrigger>
    <DropdownContent className="zs-dd-content language-dropdown-content">
      {LANGUAGES.map((lang) => (
        <DropdownItem
          key={lang.code}
          icon={<span>{lang.flag}</span>}
          onClick={() => onSelect(lang.code, lang.name)}
        >
          {lang.name}
        </DropdownItem>
      ))}
    </DropdownContent>
  </Dropdown>
);

const GeneralSettings: React.FC = () => {
  const {
    apiUrl,
    setApiUrl,
    aiLanguage,
    setAiLanguage,
  } = useSettings();

  const [conn, setConn] = useState<"checking" | "ok" | "error">("checking");

  // ASSUMED: GET /v1/config dùng làm health check của backend
  useEffect(() => {
    if (!apiUrl) {
      setConn("error");
      return;
    }
    setConn("checking");
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${apiUrl}/v1/config`, {
          signal: controller.signal,
        });
        setConn(res.ok ? "ok" : "error");
      } catch {
        if (!controller.signal.aborted) setConn("error");
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [apiUrl]);


  const aiLang = LANGUAGES.find((l) => l.name === aiLanguage);

  return (
    <div className="zs-stack">
      <style>{GENERAL_CSS}</style>

      <Group accent={BLUE} icon={<Server size={14} />} label="Connection">
        <Row
          stacked
          icon={<Server size={15} />}
          title="Backend API URL"
          hint="Address of the Zen backend this extension talks to."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <input
              type="text"
              className="zs-input zs-mono"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="http://localhost:8888"
              spellCheck={false}
            />
            {conn === "checking" && (
              <StatusChip
                color={BLUE}
                icon={<Loader2 size={12} className="zs-spin" />}
              >
                Connecting...
              </StatusChip>
            )}
            {conn === "ok" && (
              <StatusChip color="#34d399" icon={<CheckCircle2 size={12} />}>
                Connected
              </StatusChip>
            )}
            {conn === "error" && (
              <StatusChip color="#f87171" icon={<AlertCircle size={12} />}>
                Connection failed
              </StatusChip>
            )}
          </div>
        </Row>
      </Group>

      <Group accent={VIOLET} icon={<Languages size={14} />} label="Language">
        <Row
          icon={<Bot size={15} />}
          title="AI language"
          hint="Language the AI replies in."
        >
          <LanguageDropdown
            flag={aiLang?.flag || "🌐"}
            label={aiLanguage}
            onSelect={(_code, name) => setAiLanguage(name)}
          />
        </Row>

      </Group>
    </div>
  );
};

export default GeneralSettings;