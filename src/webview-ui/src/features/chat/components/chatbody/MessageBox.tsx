/**
 * ------------------------------------------------------------------
 * MessageBox
 * ------------------------------------------------------------------
 * Thành phần trung tâm hiển thị một tin nhắn trong cuộc trò chuyện.
 * Phân nhánh render sang `UserMessageBox` hoặc `AIMessageBox` tùy thuộc vào role.
 * Được bao bọc bởi Error Boundary để ngăn chặn crash toàn cục khi có lỗi render.
 * Sử dụng React.memo với so sánh shallow mặc định để tối ưu hiệu suất.
 *
 * Main features:
 * - Routing giữa User và AI message boxes
 * - Error Boundary xử lý lỗi render cục bộ
 * - Performance optimization via React.memo default shallow comparison
 * ------------------------------------------------------------------
 */

// ─── Imports ───────────────────────────────────────────────────────────
// ── React ──
import React from "react";
import { motion } from "motion/react";
import { MESSAGE_ENTER } from "@/shared/motion/motion.presets";

// ── Types & Constants ──
import { Message } from "../../types/chat/message.types";
import type { ToolAction } from "../../types/chat/response.types";
import {
  EXECUTION_STATUS,
} from "../../constants/execution-status.constants";
import { ParsedResponse } from "../../processing/parsers/response/response.parser";

// ── Components ──
import UserMessageBox from "./UserMessageBox";
import AIMessageBox from "./aimessagebox/AIMessageBox";

// ─── Interfaces ─────────────────────────────────────────────────────────
export interface MessageBoxProps {
  message: Message;
  parsedContent: ParsedResponse;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  dispatchedActionIds: Set<string>;
  failedActions?: Set<string>;
  rejectedActions?: Set<string>;
  onToolClick: (
    action: ToolAction,
    message: Message,
    index: number,
  ) => void;
  requestNumber?: number | null;
  executionState?: {
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  };
  isLastMessage?: boolean;
  hasNextAssistantMessage?: boolean;
  isRestored?: boolean;
  toolOutputs?: Record<string, { output: string; isError: boolean }>;

  nextUserMessage?: Message;
  allMessages?: Message[];
  activeTerminalIds?: Set<string>;
  attachedTerminalIds?: Set<string>;
  conversationId?: string;
  previousAssistantMessage?: Message;
  isGenerating?: boolean;
  onSendMessage?: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
    extraOptions?: {
      user_action?: string;
      edit_message_id?: string;
      parent_message_id?: string;
    },
  ) => void;
  onSelectOption?: (messageId: string, option: string) => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  onRegenerateRequest?: (messageId: string) => void;

  onBackToHome?: (summary: string) => void;
  responseNumber?: number | null;
  onRetryRequest?: (messageId: string) => void;
  /** Whether the current provider supports regenerate/revert mechanism */
  canRegenerate?: boolean;
  /** Ẩn MessageBar khi đã có bar của ToolSection đại diện cho response này */
  hideMessageBar?: boolean;
}

// ─── Error Boundary ────────────────────────────────────────────────────
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error boundary for MessageBox.
 * Catches render errors and shows a recoverable error UI instead of crashing.
 */
class MessageBoxErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[MessageBox] Render error caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      const errorColor = "var(--vscode-errorForeground, #f44336)";

      return (
        <div
          style={{
            padding: "12px 16px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "8px",
                flex: 1,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "16px",
                  height: "16px",
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: "2px",
                }}
                title="Error - Render failed"
              >
                <div
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    backgroundColor: errorColor,
                  }}
                />
              </div>
            </div>

            <div
              style={{
                flexShrink: 0,
                marginLeft: "8px",
              }}
            >
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: errorColor,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                ERROR
              </span>
            </div>
          </div>

          {this.state.error && (
            <div
              style={{
                padding: "12px 16px",
                borderRadius: "6px",
                border: `1px solid color-mix(in srgb, ${errorColor} 30%, transparent)`,
                background: `color-mix(in srgb, ${errorColor} 5%, transparent)`,
              }}
            >
              <pre
                style={{
                  fontSize: "11px",
                  color: "var(--vscode-descriptionForeground)",
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  maxHeight: "120px",
                  overflowY: "auto",
                  fontFamily: "var(--vscode-editor-font-family, monospace)",
                }}
              >
                {this.state.error.message}
              </pre>
            </div>
          )}
        </div>
      );
    }

    return <>{this.props.children}</>;
  }
}

// ─── Component ──────────────────────────────────────────────────────────
const MessageBoxComponent: React.FC<MessageBoxProps> = (props) => {
  const { message, onRevertConversation, onRegenerateRequest } = props;

  if (message.role === "user") {
    return (
      <UserMessageBox
        message={message}
        conversationId={(props as any).conversationId}
        onRevertConversation={onRevertConversation}
        onRegenerateRequest={onRegenerateRequest}
        onEditRequest={(props as any).onEditRequest}
        canRegenerate={props.canRegenerate}
      />
    );
  }

  return <AIMessageBox {...props} />;
};

// P0-03 FIX: Remove custom comparator — it omitted onEditRequest, singleLineReviewActions, conversationId
// Use default React.memo shallow comparison
const MessageBox = React.memo(MessageBoxComponent);

// Wrap with error boundary
const MessageBoxWithErrorBoundary: React.FC<MessageBoxProps> = (props) => (
  <MessageBoxErrorBoundary>
    <motion.div {...MESSAGE_ENTER}>
      <MessageBox {...props} />
    </motion.div>
  </MessageBoxErrorBoundary>
);

export default MessageBoxWithErrorBoundary;
