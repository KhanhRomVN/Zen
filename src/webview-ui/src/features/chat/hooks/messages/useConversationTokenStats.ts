/**
 * ------------------------------------------------------------------
 * useConversationTokenStats
 * ------------------------------------------------------------------
 * Tính tổng token và số request của cuộc hội thoại từ danh sách message,
 * theo chế độ đếm token (incremental/cumulative) của provider.
 *
 * Main features:
 * - Bỏ qua message đã bị huỷ
 * - Tính token theo token_count_mode của provider
 * - Trả về tokens và requests (undefined nếu bằng 0)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useMemo } from "react";

// ─── Interfaces ─────────────────────────────────────────────────────────
export interface ChatTokenStats {
  tokens: number | undefined;
  requests: number | undefined;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export const useConversationTokenStats = (
  messages: any[],
  providers: any[],
  providerId: string | undefined,
): ChatTokenStats =>
  useMemo(() => {
    let tokens = 0;
    let msgs = 0;
    let pendingReqTokens = 0;
    let historyTokens = 0;
    const tokenCountMode =
      providers.find(
        (p: any) => p.provider_id?.toLowerCase() === providerId?.toLowerCase(),
      )?.token_count_mode ?? "incremental";
    for (const msg of messages) {
      if (msg.isCancelled) continue;
      if (msg.role === "user") {
        const uTok = msg.token_usage ?? msg.usage?.prompt_tokens ?? 0;
        pendingReqTokens += uTok;
      } else if (msg.role === "assistant") {
        if (!msg.uiHidden) msgs++;
        const aResTok = msg.usage?.completion_tokens ?? msg.token_usage ?? 0;
        const reqTok =
          tokenCountMode === "cumulative"
            ? (msg.usage?.prompt_tokens ?? historyTokens + pendingReqTokens)
            : pendingReqTokens;
        tokens += reqTok + aResTok;
        historyTokens += pendingReqTokens + aResTok;
        pendingReqTokens = 0;
      }
    }

    return {
      tokens: tokens > 0 ? tokens : undefined,
      requests: msgs > 0 ? msgs : undefined,
    };
  }, [messages, providers, providerId]);