/**
 * ------------------------------------------------------------------
 * Tool Call Item
 * ------------------------------------------------------------------
 * Dòng hiển thị chung của một tool trong chat gồm icon, nhãn, trạng thái và phần thân.
 *
 * Main features:
 * - ToolCallItem : Component dòng tool dùng chung cho các renderer
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from "react";
import {
  CornerDownRight,
} from "lucide-react";
import { getToolDef } from "../../../registries/tool_catalog";

document.head.appendChild(
  Object.assign(document.createElement("style"), {
    textContent: `
.terminal-name { font-size: 13px; font-weight: 600; color: var(--vscode-editor-foreground); font-family: var(--vscode-editor-font-family, monospace); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 250px; }
.terminal-block-header { display: flex; align-items: center; justify-content: space-between; padding: 2px 12px 0px 0; background-color: transparent; border-bottom: none; user-select: none; cursor: pointer; position: relative; }
.terminal-block .terminal-block-header { background-color: var(--vscode-editorGroupHeader-tabsBackground, var(--vscode-sideBarSectionHeader-background, rgba(0, 0, 0, 0.1))); border-bottom: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.12)); }
.terminal-info { display: flex; flex-direction: column; gap: 2px; }
.terminal-header-top { display: flex; align-items: center; gap: 10px; }
.terminal-name > div > span:hover, .terminal-name > div > img:hover { text-decoration: underline; text-decoration-color: var(--vscode-focusBorder, rgba(0, 122, 204, 0.6)); text-underline-offset: 2px; }
.tr-row { display: flex; align-items: flex-start; gap: 8px; min-width: 0; padding: 4px 8px; }
.tr-wrap { border-left: 2px solid var(--tr-color); animation: tr-in .2s ease-out both; }
.tr-wrap[data-tone="pending"] { border-left-color: transparent; }
.tool-section-body .tr-wrap[data-tone="pending"] { border-left-color: var(--tr-color); }
@keyframes tr-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .tr-wrap, .tr-row.partial { animation: none; } }
.tr-body { display: flex; flex-direction: column; gap: 8px; padding: 6px 0 2px 36px; }
.tr-wrap .tr-body > * { margin-top: 0 !important; border-radius: 6px; background-color: var(--vscode-editor-background, var(--vscode-textCodeBlock-background)); }
.tr-wrap .tr-body > *, .tr-wrap .tr-body > * > * { border-color: transparent !important; outline: none !important; }
.tr-wrap .tr-body > .tr-flat { background: transparent; }
.tr-body:empty { display: none; }
.tr-row.clickable { cursor: pointer; }
.tr-row.partial { animation: tr-pulse 1.2s ease-in-out infinite; }
.tr-badge { width: 20px; height: 20px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 4px; }
.tr-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.tr-l1 { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; min-height: 20px; }
.tr-name { flex-shrink: 0; font-weight: 500; color: var(--secondary-text, var(--vscode-descriptionForeground)); }
.tr-val { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.tr-val img { width: 14px; height: 14px; flex-shrink: 0; }
.tr-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--vscode-editor-font-family, monospace); font-size: 11px; opacity: .9; color: var(--vscode-editor-foreground); }
.tr-value.link { cursor: pointer; }
.tr-value.link:hover { text-decoration: underline; }
.tr-trail { margin-left: auto; flex-shrink: 0; display: flex; align-items: center; }
.tr-path.link { cursor: pointer; }
.tr-path.link:hover { text-decoration: underline; }
.tr-l2 { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.5px; color: var(--vscode-descriptionForeground); }
@keyframes tr-pulse { 50% { opacity: .55; } }
`,
  }),
);

export type ToolCallItemTone = "success" | "error" | "pending" | "danger";

const TONE_COLOR: Record<ToolCallItemTone, string> = {
  success: "var(--success-color)",
  error: "var(--error-color)",
  // xóa thành công vẫn là success; viền kép phân biệt thao tác xóa
  danger: "var(--success-color)",
  pending: "var(--secondary-text)",
};

const TONE_BORDER: Record<ToolCallItemTone, React.CSSProperties["borderLeftStyle"]> =
  {
    success: "solid",
    error: "double",
    danger: "double",
    pending: "dashed",
  };

/** Badge chỉ có icon của một tool, dùng ở nơi không cần ToolCallItem đầy đủ. */
export const ToolBadge: React.FC<{ toolType: string }> = ({ toolType }) => {
  const icon = getToolDef(toolType)?.icon;
  if (!icon) return null;
  const { Icon, color } = icon;
  return (
    <span
      title={toolType}
      style={{
        width: 20,
        height: 20,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 4,
        background: `color-mix(in srgb, ${color} 18%, transparent)`,
      }}
    >
      <Icon size={12} strokeWidth={2} color={color} />
    </span>
  );
};

export interface ToolCallItemProps {
  toolType: string;
  fileIcon?: string;
  name: string;
  value?: React.ReactNode;
  subText?: React.ReactNode;
  badge?: React.ReactNode;
  branch?: boolean;
  tone?: ToolCallItemTone;
  isPartial?: boolean;
  tooltip?: string;
  onClick?: () => void;
  onValueClick?: () => void;
  subPath?: string;
  onSubPathClick?: () => void;
  trailing?: React.ReactNode;
  children?: React.ReactNode;
}

export const ToolCallItem: React.FC<ToolCallItemProps> = ({
  toolType,
  fileIcon,
  name,
  value,
  subText,
  branch,
  badge,
  tone = "pending",
  isPartial,
  tooltip,
  onClick,
  onValueClick,
  subPath,
  onSubPathClick,
  trailing,
  children,
}) => {
  const icon = getToolDef(toolType)?.icon;
  const Icon = icon?.Icon;
  const color = icon?.color;
  const subContent = (
    <>
      {subPath && (
        <span
          className={`tr-path${onSubPathClick ? " link" : ""}`}
          onClick={
            onSubPathClick
              ? (e) => {
                  e.stopPropagation();
                  onSubPathClick();
                }
              : undefined
          }
        >
          {subPath}
        </span>
      )}
      {subPath && subText ? " · " : null}
      {subText}
    </>
  );
  return (
    <div
      className="tr-wrap"
      data-tone={tone}
      style={
        {
          "--tr-color": TONE_COLOR[tone],
          borderLeftStyle: TONE_BORDER[tone],
        } as React.CSSProperties
      }
    >
      <div
        className={`tr-row${onClick ? " clickable" : ""}${isPartial ? " partial" : ""}`}
        title={tooltip}
        onClick={onClick}
      >
        <span
          className="tr-badge"
          style={{
            background: `color-mix(in srgb, ${color} 18%, transparent)`,
          }}
        >
          {Icon && <Icon size={12} strokeWidth={2} color={color} />}
        </span>
        <div className="tr-main">
          <div className="tr-l1">
            <span className="tr-name">{name.toUpperCase()}</span>
            {value !== undefined && value !== "" && (
              <span
                className="tr-val"
                onClick={
                  onValueClick
                    ? (e) => {
                        e.stopPropagation();
                        onValueClick();
                      }
                    : undefined
                }
              >
                {fileIcon && <img src={fileIcon} alt="" draggable={false} />}
                <span className={`tr-value${onValueClick ? " link" : ""}`}>
                  {value}
                </span>
              </span>
            )}
            {badge}
            {trailing && <span className="tr-trail">{trailing}</span>}
          </div>
          {(subPath || subText) &&
            (branch ? (
              <div
                className="tr-l2"
                style={{ display: "flex", alignItems: "center", gap: "4px" }}
              >
                <CornerDownRight size={12} style={{ flexShrink: 0 }} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                  {subContent}
                </span>
              </div>
            ) : (
              <div className="tr-l2">{subContent}</div>
            ))}
        </div>
      </div>
      <div className="tr-body">{children}</div>
    </div>
  );
};
