/**
 * ------------------------------------------------------------------
 * useProviderCapabilities
 * ------------------------------------------------------------------
 * Suy ra khả năng của provider đang dùng từ danh sách provider, account
 * và model hiện tại.
 *
 * Main features:
 * - canRegenerate     : Provider có hỗ trợ regenerate/revert hay không
 * - getMaxInputTokens(): Giới hạn input token của model hiện tại
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useCallback, useMemo, useRef } from "react";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface UseProviderCapabilitiesOptions {
  providers: any[];
  currentAccount: any;
  currentModel: any;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export const useProviderCapabilities = ({
  providers,
  currentAccount,
  currentModel,
}: UseProviderCapabilitiesOptions) => {
  // ── Refs ──
  const currentModelRef = useRef<any>(currentModel);
  currentModelRef.current = currentModel;

  // ── Derived ──
  const canRegenerate = useMemo(() => {
    if (!currentAccount?.provider_id) {
      return true;
    }
    const pc = providers.find(
      (p: any) => p.provider_id === currentAccount.provider_id,
    );
    if (!pc) {
      return true;
    }
    return pc.can_regenerate === true;
  }, [currentAccount?.provider_id, providers]);

  const getMaxInputTokens = useCallback((): number | null => {
    const m = currentModelRef.current;
    if (!m?.providerId) return null;
    const pc = providers.find(
      (p: any) => p.provider_id?.toLowerCase() === m.providerId.toLowerCase(),
    );
    const mc = pc?.models?.find(
      (x: any) => x.id?.toLowerCase() === m.id?.toLowerCase(),
    );
    return mc?.max_input_tokens ?? null;
  }, [providers]);

  return { canRegenerate, getMaxInputTokens };
};