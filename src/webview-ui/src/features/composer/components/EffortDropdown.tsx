/**
 * ------------------------------------------------------------------
 * EffortDropdown
 * ------------------------------------------------------------------
 * Chọn mức effort của model ngay trên toolbar MessageInput.
 * Chọn mức trong danh sách dọc.
 * Effort được mã hóa trong model id dạng `<base>-<effort>`.
 * ------------------------------------------------------------------
 */

import React, { useState } from "react";
import { Feather, Gauge, Flame, Sparkles, Cpu } from "lucide-react";
import { Dropdown, DropdownTrigger, DropdownContent } from "@/shared/components/ui/Dropdown";
import {
  EFFORT_LEVELS,
  splitModelAndEffort,
  type EffortLevel,
} from "@/shared/utils/model_effort.util";

export { EFFORT_LEVELS, splitModelAndEffort };
export type { EffortLevel };

export const DEFAULT_EFFORT: EffortLevel = "medium";

export const EFFORT_COLOR: Record<EffortLevel, string> = {
  low: "#6b7280",
  medium: "#3b82f6",
  high: "#10b981",
  xhigh: "#f59e0b",
  max: "#ef4444",
};

export const EFFORT_LABEL: Record<EffortLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra",
  max: "Max",
};

export const EFFORT_META: Record<
  EffortLevel,
  { icon: React.ElementType; description: string }
> = {
  low: {
    icon: Feather,
    description:
      "Minimal thinking — fastest responses, best for simple or factual tasks.",
  },
  medium: {
    icon: Gauge,
    description:
      "Balanced thinking — good reasoning without heavy compute overhead.",
  },
  high: {
    icon: Flame,
    description:
      "Deep reasoning — handles complex logic, multi-step problems well.",
  },
  xhigh: {
    icon: Sparkles,
    description:
      "Extra intense thinking — for difficult research and nuanced analysis.",
  },
  max: {
    icon: Cpu,
    description:
      "Maximum effort — full cognitive power, slowest but most thorough.",
  },
};


export function getModelEffortInfo(
  providers: any[],
  providerId?: string,
  modelId?: string,
): { base: string; effort: EffortLevel; options: EffortLevel[] } | null {
  if (!providerId || !modelId) return null;
  const { base, effort } = splitModelAndEffort(modelId);
  if (!effort) return null;
  const prov = providers.find(
    (p: any) => p.provider_id?.toLowerCase() === providerId.toLowerCase(),
  );
  if (!prov?.models) return null;
  const present = new Set<EffortLevel>();
  for (const m of prov.models as any[]) {
    const parsed = splitModelAndEffort(m.id);
    if (parsed.base === base && parsed.effort) present.add(parsed.effort);
  }
  const options = EFFORT_LEVELS.filter((lvl) => present.has(lvl));
  return { base, effort, options };
}

interface EffortDropdownProps {
  effort: EffortLevel;
  options: EffortLevel[];
  onChange: (effort: EffortLevel) => void;
}

const EffortDropdown: React.FC<EffortDropdownProps> = ({
  effort,
  options,
  onChange,
}) => {
  const [hovered, setHovered] = useState(false);

  const color = EFFORT_COLOR[effort];
  const Icon = EFFORT_META[effort].icon;
  const currentIndex = Math.max(options.indexOf(effort), 0);

  const trigger = (
    <button
      title={`Effort: ${EFFORT_LABEL[effort]}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        height: "22px",
        overflow: "hidden",
        borderRadius: "5px",
        cursor: "pointer",
        border: "none",
        outline: "none",
        color: "var(--secondary-text)",
        background: hovered ? "rgba(128,128,128,0.2)" : "rgba(128,128,128,0.12)",
        padding: "0 8px 0 0",
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "24px", height: "100%", borderRadius: "5px 0 0 5px", background: `color-mix(in srgb, ${color} 22%, transparent)` }}>
        <Icon size={12} style={{ color }} />
      </span>
      <span
        style={{
          fontSize: "11px",
          fontWeight: 600,
          textTransform: "capitalize",
        }}
      >
        {EFFORT_LABEL[effort]}
      </span>
    </button>
  );

  return (
    <Dropdown side="top" align="start" sideOffset={4} minWidth="240px">
      <DropdownTrigger asChild>{trigger}</DropdownTrigger>
      <DropdownContent size="lg">
        <div role="radiogroup" aria-label="Effort" style={{ width: "250px", boxSizing: "border-box", padding: "4px" }}>
          {options.map((lvl) => {
            const meta = EFFORT_META[lvl];
            const RowIcon = meta.icon;
            const active = lvl === effort;
            const rowColor = EFFORT_COLOR[lvl];
            return (
              <button
                key={lvl}
                type="button"
                role="radio"
                aria-checked={active}
                title={meta.description}
                onClick={() => onChange(lvl)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "9px",
                  width: "100%",
                  height: "42px",
                  padding: "0 8px 0 6px",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                  textAlign: "left",
                  background: active ? `color-mix(in srgb, ${rowColor} 14%, transparent)` : "transparent",
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "rgba(128,128,128,0.12)"; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", flexShrink: 0, borderRadius: "6px", background: `color-mix(in srgb, ${rowColor} 18%, transparent)`, color: rowColor }}>
                  <RowIcon size={14} />
                </span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "1px" }}>
                  <span style={{ fontSize: "11.5px", fontWeight: 700, color: active ? rowColor : "var(--primary-text)" }}>
                    {EFFORT_LABEL[lvl]}
                  </span>
                  <span style={{ fontSize: "10px", color: "var(--secondary-text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {meta.description.split("—").pop()?.trim()}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </DropdownContent>
    </Dropdown>
  );
};

export default EffortDropdown;