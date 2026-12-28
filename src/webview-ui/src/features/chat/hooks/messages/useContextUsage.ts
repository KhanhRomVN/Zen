/**
 * ------------------------------------------------------------------
 * useContextUsage
 * ------------------------------------------------------------------
 * Tính lượng token context đã dùng của cuộc hội thoại.
 *
 * Main features:
 * - Cộng dồn prompt/completion/total token từ danh sách message
 * - Bỏ qua message đã bị huỷ
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useMemo } from "react";

// ── Types ──
import { Message } from "../../types/chat/message.types";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ContextUsage {
  prompt: number;
  completion: number;
  total: number;
}

// ─── Hook ───────────────────────────────────────────────────────────────
/**
 * Hook to calculate context token usage
 */
export const useContextUsage = (messages: Message[]): ContextUsage =>
  useMemo(
    () =>
      messages.reduce(
        (acc, msg) => {
          if (msg.isCancelled) return acc;
          if (msg.token_usage) {
            acc.total += msg.token_usage;
            if (msg.usage) {
              acc.prompt += msg.usage.prompt_tokens || 0;
              acc.completion += msg.usage.completion_tokens || 0;
            } else if (msg.role === "user") {
              acc.prompt += msg.token_usage;
            } else {
              acc.completion += msg.token_usage;
            }
          } else if (msg.usage) {
            acc.prompt += msg.usage.prompt_tokens || 0;
            acc.completion += msg.usage.completion_tokens || 0;
            acc.total += msg.usage.total_tokens || 0;
          }
          return acc;
        },
        { prompt: 0, completion: 0, total: 0 },
      ),
    [messages],
  );
