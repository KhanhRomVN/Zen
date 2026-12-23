/**
 * ------------------------------------------------------------------
 * useConversationTokenPeak
 * ------------------------------------------------------------------
 * Theo dõi tổng token hiện tại của conversation và peak cao nhất đã
 * lưu theo provider + model, tự ghi peak mới lên backend khi vượt peak.
 *
 * Main features:
 * - formatTokenCount() : Định dạng số token (k, M)
 * - Đọc peak đã lưu từ /v1/tokens/conversation-peak
 * - Ghi peak mới khi tổng token hiện tại vượt peak
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useRef, useState } from "react";

// ── Hooks ──
import { useDbFetch } from "../../../../shared/hooks/useDbFetch";

// ── Utils ──
import { formatCompactCount } from "@/shared/utils/tokenizer.util";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ConversationTokenPeak {
  currentTotalTokenConv: number;
  maxTotalTokenConv: number;
}

// ─── Functions ──────────────────────────────────────────────────────────
export const formatTokenCount = (n: number): string =>
  formatCompactCount(n, { kSuffix: "k" });

// ─── Hook ───────────────────────────────────────────────────────────────
/**
 * Trả về tổng token hiện tại của conversation và peak cao nhất đã lưu
 * theo provider + model. Tự ghi peak mới lên backend khi current vượt peak.
 */
export const useConversationTokenPeak = (
  providerId: string,
  modelId: string,
  currentTotal: number,
): ConversationTokenPeak => {
  // ── State ──
  const dbFetch = useDbFetch();
  const [storedPeak, setStoredPeak] = useState(0);

  // ── Refs ──
  const storedPeakRef = useRef(0);
  storedPeakRef.current = storedPeak;

  // ── Effects ──
  useEffect(() => {
    if (!providerId || !modelId) {
      setStoredPeak(0);
      return;
    }
    let cancelled = false;
    const qs = `provider_id=${encodeURIComponent(providerId)}&model_id=${encodeURIComponent(modelId)}`;
    dbFetch(`/v1/tokens/conversation-peak?${qs}`)
      .then((res) => res.json())
      .then((result) => {
        if (cancelled) return;
        setStoredPeak(result?.data?.max_total_token ?? 0);
      })
      .catch(() => {
        if (!cancelled) setStoredPeak(0);
      });
    return () => {
      cancelled = true;
    };
  }, [providerId, modelId, dbFetch]);

  useEffect(() => {
    if (!providerId || !modelId || currentTotal <= storedPeakRef.current) return;
    setStoredPeak(currentTotal);
    dbFetch("/v1/tokens/conversation-peak", {
      method: "POST",
      body: JSON.stringify({
        provider_id: providerId,
        model_id: modelId,
        total_tokens: currentTotal,
      }),
    }).catch(() => {});
  }, [providerId, modelId, currentTotal, dbFetch]);

  return {
    currentTotalTokenConv: currentTotal,
    maxTotalTokenConv: Math.max(storedPeak, currentTotal),
  };
};