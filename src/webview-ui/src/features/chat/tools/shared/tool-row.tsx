import React from "react";
import {
  BookOpen,
  CornerDownRight,
  FilePlus,
  FileSearch,
  FileText,
  FolderTree,
  HelpCircle,
  Inbox,
  Mail,
  Pencil,
  Search,
  Terminal,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { TOOL_REGISTRY } from "../tool.registry";

const TOOL_ROW_CSS = `
.tr-row { display: flex; align-items: flex-start; gap: 8px; min-width: 0; padding: 4px 8px; }
.tr-wrap { border-left: 2px solid var(--tr-color); animation: tr-in .2s ease-out both; }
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
`;

export type ToolRowTone = "success" | "error" | "pending" | "danger";

const TONE_COLOR: Record<ToolRowTone, string> = {
  success: "var(--success-color)",
  error: "var(--error-color)",
  // xóa thành công vẫn là success; viền kép phân biệt thao tác xóa
  danger: "var(--success-color)",
  pending: "var(--secondary-text)",
};

const TONE_BORDER: Record<ToolRowTone, React.CSSProperties["borderLeftStyle"]> = {
  success: "solid",
  error: "double",
  danger: "double",
  pending: "dashed",
};

const TOOL_ICONS = {
  read: { Icon: FileText, color: "#4fc1ff" },
  write: { Icon: FilePlus, color: "#4ec9b0" },
  edit: { Icon: Pencil, color: "#dcdcaa" },
  delete: { Icon: Trash2, color: "#f14c4c" },
  list: { Icon: FolderTree, color: "#c586c0" },
  find: { Icon: FileSearch, color: "#ce9178" },
  grep: { Icon: Search, color: "#569cd6" },
  terminal: { Icon: Terminal, color: "#b5cea8" },
  skill: { Icon: BookOpen, color: "#d7ba7d" },
  mail: { Icon: Mail, color: "#9cdcfe" },
  "mail-receive": { Icon: Inbox, color: "#ff79c6" },
  "agent-add": { Icon: UserPlus, color: "#4ec9b0" },
  "agent-delete": { Icon: UserMinus, color: "#f14c4c" },
  agents: { Icon: Users, color: "#a78bfa" },
  question: { Icon: HelpCircle, color: "#3794ff" },
} as const satisfies Record<string, { Icon: LucideIcon; color: string }>;

export type ToolIconKey = keyof typeof TOOL_ICONS;

export const TOOL_TYPE_ICON: Record<string, ToolIconKey> = {
  [TOOL_REGISTRY.readFile.id]: "read",
  [TOOL_REGISTRY.writeToFile.id]: "write",
  [TOOL_REGISTRY.replaceInFile.id]: "edit",
  [TOOL_REGISTRY.deleteFile.id]: "delete",
  [TOOL_REGISTRY.listFiles.id]: "list",
  [TOOL_REGISTRY.findFiles.id]: "find",
  [TOOL_REGISTRY.grep.id]: "grep",
  [TOOL_REGISTRY.runCommand.id]: "terminal",
  [TOOL_REGISTRY.readSkill.id]: "skill",
  [TOOL_REGISTRY.sendMessage.id]: "mail",
  receive_message: "mail-receive",
  [TOOL_REGISTRY.createAgent.id]: "agent-add",
  [TOOL_REGISTRY.deleteAgent.id]: "agent-delete",
  [TOOL_REGISTRY.listAgents.id]: "agents",
  question: "question",
};

/** Badge chỉ có icon của một tool, dùng ở nơi không cần ToolRow đầy đủ. */
export const ToolBadge: React.FC<{ toolType: string }> = ({ toolType }) => {
  const key = TOOL_TYPE_ICON[toolType];
  if (!key) return null;
  const { Icon, color } = TOOL_ICONS[key];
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


export interface ToolRowProps {
  /** Badge lucide, không viền, nền nhạt theo màu tool */
  toolIcon: ToolIconKey;
  /** File/folder icon (src) shown next to the value text */
  fileIcon?: string;
  name: string;
  value?: React.ReactNode;
  subText?: React.ReactNode;
  /** Icon rẽ nhánh trước dòng 2, dùng cho tool thao tác file */
  branch?: boolean;
  tone?: ToolRowTone;
  isPartial?: boolean;
  tooltip?: string;
  onClick?: () => void;
  onValueClick?: () => void;
  subPath?: string;
  onSubPathClick?: () => void;
  trailing?: React.ReactNode;
  /** Khối expand, nằm trong cùng borderLeft với dòng tool */
  children?: React.ReactNode;
}

/** Line 1: badge, tool name, [fileIcon + value]. Line 2: supporting text. Border-left style changes with state. */
export const ToolRow: React.FC<ToolRowProps> = ({
  toolIcon,
  fileIcon,
  name,
  value,
  subText,
  branch,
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
  const { Icon, color } = TOOL_ICONS[toolIcon];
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
      <style>{TOOL_ROW_CSS}</style>
      <span
        className="tr-badge"
        style={{ background: `color-mix(in srgb, ${color} 18%, transparent)` }}
      >
        <Icon size={12} strokeWidth={2} color={color} />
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
              <span className={`tr-value${onValueClick ? " link" : ""}`}>{value}</span>
            </span>
          )}
          {trailing && <span className="tr-trail">{trailing}</span>}
        </div>
        {(subPath || subText) &&
          (branch ? (
            <div className="tr-l2" style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <CornerDownRight size={12} style={{ flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{subContent}</span>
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