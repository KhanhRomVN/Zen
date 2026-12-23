/**
 * ------------------------------------------------------------------
 * PromptSettingsDropdown
 * ------------------------------------------------------------------
 * Dropdown gộp các cài đặt phụ thuộc vào prompt-length:
 *   1. Style Code   — chọn preset system prompt style
 *   2. Tool Format  — chọn XML hoặc JSON cho tool calls
 *
 * Trigger button: pill hiển thị các icon liên tiếp.
 * Khi promptLengthMode === "none": chỉ hiển thị icon Tool Format (formatOnly).
 * ------------------------------------------------------------------
 */

import { DEFAULT_TOOL_FORMAT } from '@/shared/types/tool-format';
import type { ToolFormat } from '@/shared/types/tool-format';
import React, { useState } from "react";
import { Stethoscope, Sparkles, Code2, Check, Zap } from "lucide-react";
import type { SystemPromptMode } from "@/features/chat/chat.exports";
import { Dropdown, DropdownTrigger, DropdownContent } from "@/shared/components/ui/Dropdown";
import {
  SimpleTooltip,
  TooltipHeader,
  TooltipRow,
  TooltipCard,
} from "@/shared/components/ui/Tooltip";




// ─── Local Definitions for STYLE_CODE_MODE_META & StyleCodeTriggerIcon ──
// These were previously imported from ModelAccountPickerDrawer but are not exported there.
// Defining them locally to fix the TypeScript error.

interface StyleCodeModeMeta {
  key: SystemPromptMode;
  label: string;
  desc: string;
  color: string;
  icon: React.ReactNode;
}

export const STYLE_CODE_MODE_META: StyleCodeModeMeta[] = [
  {
    key: "fast",
    label: "Fast",
    desc: "Minimal confirmations, quick edits",
    color: "#f59e0b",
    icon: <Zap size={14} />,
  },
  {
    key: "balanced",
    label: "Balanced",
    desc: "Moderate confirmations, standard flow",
    color: "#3b82f6",
    icon: <Stethoscope size={14} />,
  },
  {
    key: "thorough",
    label: "Thorough",
    desc: "Extensive checks, detailed explanations",
    color: "#a855f7",
    icon: <Sparkles size={14} />,
  },
];

const StyleCodeTriggerIcon: React.FC<{ mode: SystemPromptMode }> = ({ mode }) => {
  const meta = STYLE_CODE_MODE_META.find(m => m.key === mode);
  return (
    <span style={{ display: "inline-flex", alignItems: "center" }}>
      {meta?.icon || <Code2 size={14} />}
    </span>
  );
};

// ─── Aliases ────────────────────────────────────────────────────────────

const FormatIcon = Code2;

const FORMAT_COLORS = { json: "#3b82f6", xml: "#f59e0b" } as const;

const FormatText: React.FC<{ format: ToolFormat }> = ({ format }) => (
  <span
    style={{
      fontSize: "9px",
      fontWeight: 700,
      letterSpacing: "0.04em",
      lineHeight: 1,
      textTransform: "uppercase",
      color: FORMAT_COLORS[format],
    }}
  >
    {format}
  </span>
);

// ─── Tick Box ───────────────────────────────────────────────────────────
const TickBox: React.FC<{
  isOn: boolean;
  onToggle: () => void;
}> = ({ isOn, onToggle }) => (
  <button
    role="checkbox"
    aria-checked={isOn}
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    style={{
      width: "16px",
      height: "16px",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: "3px",
      flexShrink: 0,
      cursor: "pointer",
      padding: 0,
      background: isOn
        ? "var(--vscode-button-background)"
        : "var(--vscode-checkbox-background)",
      border: `1px solid ${
        isOn
          ? "var(--vscode-button-background)"
          : "var(--vscode-checkbox-border)"
      }`,
      color: "var(--vscode-button-foreground)",
      transition: "background 0.15s ease, border-color 0.15s ease",
    }}
  >
    {isOn && <Check size={12} strokeWidth={3} />}
  </button>
);

// ─── Props ──────────────────────────────────────────────────────────────
interface PromptSettingsDropdownProps {
  // Style Code
  systemPromptMode: SystemPromptMode;
  onSelectSystemPromptMode: (mode: SystemPromptMode) => void;


  // Tool Format (xml | json)
  toolFormat?: ToolFormat;
  onToolFormatToggle?: () => void;
  formatOnly?: boolean;
}

// ─── Divider ────────────────────────────────────────────────────────────
const Divider: React.FC = () => (
  <div
    style={{
      height: "1px",
      backgroundColor: "var(--vscode-widget-border, rgba(255,255,255,0.07))",
      margin: "4px 12px",
    }}
  />
);

// ─── Section Row (non-clickable) ────────────────────────────────────────
const SectionLabel: React.FC<{ label: string }> = ({ label }) => (
  <div
    style={{
      padding: "8px 12px 4px",
      fontSize: "10px",
      fontWeight: 700,
      color: "var(--vscode-descriptionForeground, #888)",
      textTransform: "uppercase",
      letterSpacing: "0.06em",
    }}
  >
    {label}
  </div>
);

// ─── Component ──────────────────────────────────────────────────────────
const PromptSettingsDropdown: React.FC<PromptSettingsDropdownProps> = ({
  systemPromptMode,
  onSelectSystemPromptMode,
  toolFormat = DEFAULT_TOOL_FORMAT,
  onToolFormatToggle,
  formatOnly = false,
}) => {
  const [hovered, setHovered] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const styleCodeMeta =
    STYLE_CODE_MODE_META.find((m) => m.key === systemPromptMode) ??
    STYLE_CODE_MODE_META.find((m) => m.key === "balanced")!;

  if (formatOnly) {
    const isJson = toolFormat === "json";
    const formatColor = isJson
      ? "#3b82f6"
      : "var(--vscode-descriptionForeground, #888)";
    return (
      <SimpleTooltip
        content={
          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <span style={{ color: formatColor, opacity: isJson ? 1 : 0.6 }}>
              <FormatIcon size={11} />
            </span>
            <span style={{ fontWeight: 600, color: formatColor }}>
              Format {isJson ? "JSON" : "XML"}
            </span>
          </div>
        }
      >
        <button
          onClick={() => onToolFormatToggle?.()}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            height: "24px",
            boxSizing: "border-box",
            borderRadius: "6px",
            cursor: "pointer",
            transition: "all 0.15s ease-in-out",
            border: "1px solid transparent",
            background: hovered
              ? "rgba(128, 128, 128, 0.16)"
              : "rgba(128, 128, 128, 0.06)",
            padding: "0 6px",
          }}
        >
          <FormatText format={toolFormat} />
        </button>
      </SimpleTooltip>
    );
  }

  // ── Trigger pill: 3 icons liên tiếp ──────────────────────────────────
  const pill = (
    <button
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: "24px",
        boxSizing: "border-box",
        borderRadius: "6px",
        cursor: "pointer",
        transition: "all 0.15s ease-in-out",
        border: "1px solid transparent",
        background: hovered
          ? "rgba(128, 128, 128, 0.16)"
          : "rgba(128, 128, 128, 0.06)",
        padding: "0 5px",
        gap: "4px",
      }}
    >
      {/* Icon 1: Style Code */}
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          color: styleCodeMeta.color,
        }}
      >
        <StyleCodeTriggerIcon mode={systemPromptMode} />
      </span>

      {/* Micro-divider */}
      <span
        style={{
          width: "1px",
          height: "12px",
          background: "var(--vscode-widget-border, rgba(128,128,128,0.25))",
          flexShrink: 0,
        }}
      />

      {/* Icon 5: Tool Format */}
      <span style={{ display: "inline-flex", alignItems: "center" }}>
        <FormatText format={toolFormat} />
      </span>
    </button>
  );

  const tooltipContent = (
    <TooltipCard>
      <TooltipHeader
        icon={<StyleCodeTriggerIcon mode={systemPromptMode} />}
        title={styleCodeMeta.label}
        color={styleCodeMeta.color}
      />
      <div
        style={{
          height: "1px",
          background: "rgba(128, 128, 128, 0.18)",
        }}
      />

      <TooltipRow
        icon={<FormatIcon size={13} />}
        label="Format"
        value={toolFormat === "json" ? "JSON" : "XML"}
        color="#3b82f6"
      />
    </TooltipCard>
  );

  return (
    <SimpleTooltip content={tooltipContent} disabled={dropdownOpen}>
      <span style={{ display: "inline-flex" }}>
        <Dropdown
          side="top"
          align="start"
          sideOffset={4}
          minWidth="260px"
          onOpenChange={setDropdownOpen}
        >
          <DropdownTrigger asChild>{pill}</DropdownTrigger>
          <DropdownContent size="lg">
            {/* ── Section 1: Style Code ── */}
            <SectionLabel label="Style Code" />

            {STYLE_CODE_MODE_META.map((meta) => {
              const isSelected = systemPromptMode === meta.key;
              return (
                <button
                  key={meta.key}
                  onClick={() =>
                    onSelectSystemPromptMode(meta.key)
                  }
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    background:
                      isSelected
                        ? `color-mix(in srgb, ${meta.color} 10%, transparent)`
                        : "transparent",
                    borderLeft:
                      isSelected
                        ? `3px solid ${meta.color}`
                        : "3px solid transparent",
                    border: "none",
                    borderRight: "none",
                    borderTop: "none",
                    borderBottom: "none",
                    cursor: "pointer",
                    transition: "background 0.12s ease",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected)
                      e.currentTarget.style.background =
                        "var(--hover-bg, rgba(128,128,128,0.08))";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected)
                      e.currentTarget.style.background = isSelected
                        ? `color-mix(in srgb, ${meta.color} 10%, transparent)`
                        : "transparent";
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "28px",
                      height: "28px",
                      borderRadius: "7px",
                      backgroundColor: `color-mix(in srgb, ${meta.color} 15%, transparent)`,
                      color: meta.color,
                      flexShrink: 0,
                    }}
                  >
                    {meta.icon}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "12.5px",
                        fontWeight: 600,
                        color: "var(--primary-text)",
                        marginBottom: "1px",
                      }}
                    >
                      {meta.label}
                      {isSelected && (
                        <span
                          style={{
                            marginLeft: "6px",
                            fontSize: "9px",
                            color: meta.color,
                            fontWeight: 700,
                          }}
                        >
                          ●
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: "10.5px",
                        color: "var(--secondary-text)",
                        lineHeight: 1.35,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {meta.desc}
                    </div>
                  </div>
                </button>
              );
            })}

            <Divider />

            {/* ── Section 5: Tool Format ── */}
            <SectionLabel label="Tool Format" />

            {(
              [
                {
                  key: "xml",
                  label: "XML tool calls",
                  desc: "AI uses XML tags for tool calls (default)",
                },
                {
                  key: "json",
                  label: "JSON tool calls",
                  desc: "AI uses fenced JSON objects for tool calls",
                },
              ] as const
            ).map((opt) => {
              const isSelected = toolFormat === opt.key;
              const color = FORMAT_COLORS[opt.key];
              return (
                <button
                  key={opt.key}
                  onClick={() => {
                    if (!isSelected) onToolFormatToggle?.();
                  }}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    background: isSelected
                      ? `color-mix(in srgb, ${color} 10%, transparent)`
                      : "transparent",
                    borderLeft: isSelected
                      ? `3px solid ${color}`
                      : "3px solid transparent",
                    border: "none",
                    borderRight: "none",
                    borderTop: "none",
                    borderBottom: "none",
                    cursor: "pointer",
                    transition: "background 0.12s ease",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected)
                      e.currentTarget.style.background =
                        "var(--hover-bg, rgba(128,128,128,0.08))";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "28px",
                      height: "28px",
                      borderRadius: "7px",
                      backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
                      flexShrink: 0,
                    }}
                  >
                    <FormatText format={opt.key} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "12.5px",
                        fontWeight: 600,
                        color: "var(--primary-text)",
                        marginBottom: "1px",
                      }}
                    >
                      {opt.label}
                      {isSelected && (
                        <span
                          style={{
                            marginLeft: "6px",
                            fontSize: "9px",
                            color,
                            fontWeight: 700,
                          }}
                        >
                          ●
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: "10.5px",
                        color: "var(--secondary-text)",
                        lineHeight: 1.35,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </DropdownContent>
        </Dropdown>
      </span>
    </SimpleTooltip>
  );
};

export default PromptSettingsDropdown;
