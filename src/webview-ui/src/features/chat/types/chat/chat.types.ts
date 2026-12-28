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
  sessionId: number;
  folderPath: string | null;
  conversationId?: string | null;
  canAccept: boolean;
}
