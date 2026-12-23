/**
 * ------------------------------------------------------------------
 * Chat Body Types
 * ------------------------------------------------------------------
 * Định nghĩa các kiểu dữ liệu (interfaces) được sử dụng bởi thành phần
 * ChatBody và các sub-component liên quan. Bao gồm props chính của
 * container chat và các trạng thái mở rộng cho luồng tool execution.
 *
 * Main types:
 * - ChatBodyProps          : Props của component ChatBody (messages, execution, terminal, search...)
 * ------------------------------------------------------------------
 */

// ─── Imports ──────────────────────────────────────────────────────────
// ── React ─
import type { ToolFormat } from '@/shared/types/tool-format';
import React from "react";

// ── Types & Constants ──
import { Message } from "./message.types";
import type { ToolAction } from "./response.types";
import {
  EXECUTION_STATUS,
} from "../../constants/execution-status.constants";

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

  executionState?: {
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  };
  toolOutputs?: Record<string, { output: string; isError: boolean }>;
  onLoadConversation?: (
    conversationId: string,
    tabId: number,
    folderPath: string | null,
  ) => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  onRegenerateRequest?: (messageId: string) => void;
  onAutoScrollPausedChange?: (paused: boolean) => void;
  scrollToBottomRef?: React.MutableRefObject<(() => void) | null>;
  isContinuing?: boolean;

  onBackToHome?: (summary: string) => void;
  /** Loading state when restoring conversation from history */
  isLoadingConversation?: boolean;
  /** Whether the current provider supports regenerate/revert mechanism */
  canRegenerate?: boolean;
  activeTerminalIds?: Set<string>;
  attachedTerminalIds?: Set<string>;
  conversationId?: string;
  workflowAgentId?: string | null;
  previousAssistantMessage?: Message;
  isRestored?: boolean;

  hasInitialMessage?: boolean;

  isSearchOpen?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  onCloseSearch?: () => void;
  /** Tool call format for this conversation */
  toolFormat?: ToolFormat;
  
}