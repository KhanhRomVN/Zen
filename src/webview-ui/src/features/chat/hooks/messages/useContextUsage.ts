/**
 * ------------------------------------------------------------------
 * useContextUsage
 * ------------------------------------------------------------------
 * Tính lượng token context đã dùng của cuộc hội thoại theo cách tăng
 * dần, chỉ cộng thêm các message mới khi có thể.
 *
 * Main features:
 * - Cộng dồn prompt/completion/total token từ danh sách message
 * - Bỏ qua message đã bị huỷ
 * - Cache kết quả trước đó để tính incremental
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useMemo, useRef } from "react";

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
 * Hook to calculate context token usage with incremental computation
 */
export const useContextUsage = (messages: Message[]): ContextUsage => {
  // ── Refs ──

  const lastContextUsageLengthRef = useRef(0);
  const lastContextUsageRef = useRef<ContextUsage>({
    prompt: 0,
    completion: 0,
    total: 0,
  });

  // ── Derived ──
  const contextUsage = useMemo(() => {
    const canUseIncremental =
      messages.length >= lastContextUsageLengthRef.current;

    let result: ContextUsage;

    if (canUseIncremental && lastContextUsageLengthRef.current > 0) {
      // Start from previous result and add new messages
      result = { ...lastContextUsageRef.current };

      const newMessages = messages.slice(lastContextUsageLengthRef.current);

      for (const msg of newMessages) {
        if (msg.isCancelled) continue;
        if (msg.token_usage) {
          result.total += msg.token_usage;
          if (msg.usage) {
            result.prompt += msg.usage.prompt_tokens || 0;
            result.completion += msg.usage.completion_tokens || 0;
          } else if (msg.role === "user") {
            result.prompt += msg.token_usage;
          } else {
            result.completion += msg.token_usage;
          }
        } else if (msg.usage) {
          result.prompt += msg.usage.prompt_tokens || 0;
          result.completion += msg.usage.completion_tokens || 0;
          result.total += msg.usage.total_tokens || 0;
        }
      }
    } else {
      result = messages.reduce(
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
      );
    }

    // Cache result for next incremental update
    lastContextUsageLengthRef.current = messages.length;
    lastContextUsageRef.current = result;
    return result;
  }, [messages]);

  return contextUsage;
};
