/**
 * ------------------------------------------------------------------
 * Renderer Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cho việc render nội dung chat: nhóm nội dung, block do
 * parser tạo ra, props dùng chung cho các renderer và các cấu trúc
 * phụ trợ (diff, file tree).
 *
 * Main types:
 * - GroupType           : Các loại nhóm nội dung render trong chat
 * - ContentBlock        : Block của parser (GroupType không có key)
 * - BaseRendererProps   : Props chung cho mọi renderer
 * - MergedRendererProps : Props cho renderer hỗ trợ merged actions
 * - FileNode            : Node của cây file
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolAction } from '../chat/response.types';
import type { Message, Question } from '../chat/message.types';
import { ToolOutputs } from "@/features/chat/types/tool/tool_outputs.types";


// ─── Types ──────────────────────────────────────────────────────────────
// ============= GROUP TYPES =============

/**
 * Represents different types of content groups that can be rendered in the chat
 */
export type GroupType =
  | {
      type: "tools";
      items: { action: ToolAction; index: number }[];
      key: string;
    }
  | { type: "markdown"; content: string; key: string }
  | { type: "code"; content: string; language: string; key: string }
  | {
      type: "question";
      options: string[];
      title?: string;
      optional?: boolean;
      questions?: Question[];
      selectedOption?: string;
      questionAnswers?: Record<string, any>;
      key: string;
    }
  | {
      type: "error";
      content: string;
      errorCode?: string;
      toolName?: string;
      toolParams?: Record<string, any>;
      key: string;
    }
  | { type: "warning"; label: string; message: string; key: string }
  | { type: "thinking"; content: string; key: string }
  | { type: "conversation_title"; content: string; key: string }
  | { type: "response_number"; content: string; key: string };

export type { ContentBlock } from '../chat/response.types';

// ============= RENDERER PROPS =============

/**
 * Common props shared across all renderer components
 */
export interface BaseRendererProps {
  action: ToolAction;
  actionIndex: number;
  messageId: string;
  isActionClicked: boolean;
  isActiveGroup?: boolean;
  isLastMessage?: boolean;
  isLastItemInList?: boolean;
  isRestored?: boolean;
  toolOutputs?: ToolOutputs;
  allMessages?: Message[];
  fileStatsMap: Record<string, { lines: number; loading: boolean }>;
  onToolClick: (
    action: ToolAction,
    messageId: string,
    index: number,
  ) => void;
  conversationId?: string;
  /**
   * Khi true: tool đã được claude thực thi trên sandbox (claude provider),
   * Zen chỉ hiển thị — dot luôn green, không show Accept/Reject buttons.
   */
  isDisplayOnly?: boolean;
}

/**
 * Props for renderers that support merged actions (write, replace)
 */
export interface MergedRendererProps extends BaseRendererProps {
  mergedItems?: { action: ToolAction; index: number }[];
}


/**
 * File tree node structure
 */
export interface FileNode {
  name: string;
  type: "file" | "folder";
  path: string;
  children?: FileNode[];
}
