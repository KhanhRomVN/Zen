/**
 * ------------------------------------------------------------------
 * Chat Body Types
 * ------------------------------------------------------------------
 * Định nghĩa các kiểu dữ liệu (interfaces) được sử dụng bởi thành phần
 * ChatBody và các sub-component liên quan. Bao gồm props chính của
 * container chat và các trạng thái mở rộng cho luồng tool execution.
 *
 * Main types:
 * - ChatBodyProps : Props của component ChatBody (messages, execution, terminal, search...)
 * ------------------------------------------------------------------
 */

// ─── Imports ──────────────────────────────────────────────────────────
// ── React ─

import React from "react";

// ── Types & Constants ──
import { Message } from "./message.types";
import type { ToolAction } from "./response.types";


// ─── Interfaces ────────────────────────────────────────────────────────
export interface ChatBodyProps {
  messages: Message[];
  isProcessing: boolean;
  onSendToolRequest?: (
    action: ToolAction | ToolAction[],
    message: Message,
    isAutoTrigger?: boolean,
  ) => void;
  onSendMessage?: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipFirstRequestLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
    extraOptions?: {
      user_action?: string;
      edit_message_id?: string;
      parent_message_id?: string;
    },
  ) => void | Promise<void>;
  onSelectOption?: (messageId: string, option: string) => void;


  toolOutputs?: Record<string, { output: string; isError: boolean }>;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  onAutoScrollPausedChange?: (paused: boolean) => void;
  scrollToBottomRef?: React.MutableRefObject<(() => void) | null>;

  onBackToHome?: (summary: string) => void;
  /** Loading state when restoring conversation from history */
  isLoadingConversation?: boolean;
  /** Whether the current provider supports regenerate/revert mechanism */
  canRegenerate?: boolean;
  conversationId?: string;
  workflowAgentId?: string | null;
  isRestored?: boolean;

  isSearchOpen?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  onCloseSearch?: () => void;
}
