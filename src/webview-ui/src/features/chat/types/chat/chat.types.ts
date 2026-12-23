/**
 * ------------------------------------------------------------------
 * Chat Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cơ bản mô tả một phiên chat trong feature chat.
 *
 * Main types:
 * - ChatSession : Thông tin phiên chat (session, workspace, conversation)
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface ChatSession {
  sessionId: number;          // unique identifier for the chat session
  folderPath: string | null;  // workspace folder path
  conversationId?: string | null; // conversation ID for loading history
  canAccept: boolean;         // whether the chat can accept new messages
}
