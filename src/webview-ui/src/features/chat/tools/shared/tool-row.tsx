/**
 * ------------------------------------------------------------------
 * Tool Row
 * ------------------------------------------------------------------
 * Dòng hiển thị chung của một tool trong chat gồm icon, nhãn, trạng thái và phần thân.
 *
 * Main features:
 * - ToolRow : Component dòng tool dùng chung cho các renderer
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import "./tool-row.css";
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
import { TOOL_IDS } from "../tool-ids";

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
  [TOOL_IDS.READ_FILE]: "read",
  [TOOL_IDS.WRITE_TO_FILE]: "write",
  [TOOL_IDS.REPLACE_IN_FILE]: "edit",
  [TOOL_IDS.DELETE_FILE]: "delete",
  [TOOL_IDS.LIST_FILES]: "list",
  [TOOL_IDS.FIND_FILES]: "find",
  [TOOL_IDS.GREP]: "grep",
  [TOOL_IDS.RUN_COMMAND]: "terminal",
  [TOOL_IDS.READ_SKILL]: "skill",
  [TOOL_IDS.SEND_MESSAGE]: "mail",
  receive_message: "mail-receive",
  [TOOL_IDS.CREATE_AGENT]: "agent-add",
  [TOOL_IDS.DELETE_AGENT]: "agent-delete",
  [TOOL_IDS.LIST_AGENTS]: "agents",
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