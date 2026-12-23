/**
 * ------------------------------------------------------------------
 * Queued Message Store
 * ------------------------------------------------------------------
 * Zustand store giữ hàng đợi tin nhắn người dùng gửi khi agent đang
 * xử lý, theo từng conversation. Tin nhắn mới được nối vào tin đã xếp.
 *
 * Main actions:
 * - enqueue() : Thêm text và file vào hàng đợi của conversation
 * - take()    : Lấy và xoá tin nhắn đã xếp của conversation
 * - clear()   : Xoá tin nhắn đã xếp của conversation
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Store ──
import { create } from "zustand";

// ─── Interfaces ─────────────────────────────────────────────────────────
export interface QueuedMessage {
  text: string;
  files: any[];
}

interface QueuedMessageStore {
  queued: Record<string, QueuedMessage>;
  enqueue: (conversationId: string, text: string, files: any[]) => void;
  take: (conversationId: string) => QueuedMessage | null;
  clear: (conversationId: string) => void;
}

// ─── Store ──────────────────────────────────────────────────────────────
export const useQueuedMessageStore = create<QueuedMessageStore>((set, get) => ({
  queued: {},
  enqueue: (conversationId, text, files) =>
    set((state) => {
      const prev = state.queued[conversationId];
      return {
        queued: {
          ...state.queued,
          [conversationId]: {
            text: prev?.text ? `${prev.text}\n${text}` : text,
            files: [...(prev?.files ?? []), ...files],
          },
        },
      };
    }),
  take: (conversationId) => {
    const item = get().queued[conversationId];
    if (!item) return null;
    set((state) => {
      const next = { ...state.queued };
      delete next[conversationId];
      return { queued: next };
    });
    return item;
  },
  clear: (conversationId) =>
    set((state) => {
      const next = { ...state.queued };
      delete next[conversationId];
      return { queued: next };
    }),
}));