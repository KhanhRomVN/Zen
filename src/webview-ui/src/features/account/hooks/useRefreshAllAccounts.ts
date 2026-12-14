import { useState } from "react";
import type { FlatAccount } from "../types/account.types";
import type { useAccounts } from "./useAccounts";

type AccountsState = ReturnType<typeof useAccounts>;

interface UseRefreshAllAccountsOptions {
  accounts: FlatAccount[];
  providerConfigs: AccountsState["providerConfigs"];
  pagination: AccountsState["pagination"];
  fetchAccounts: AccountsState["fetchAccounts"];
  refreshAccountToken: AccountsState["refreshAccountToken"];
}

export const useRefreshAllAccounts = ({
  accounts,
  providerConfigs,
  pagination,
  fetchAccounts,
  refreshAccountToken,
}: UseRefreshAllAccountsOptions) => {
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [refreshingIds, setRefreshingIds] = useState<Set<string>>(new Set());
  const [refreshResults, setRefreshResults] = useState<
    Record<string, { success: boolean; error?: string }>
  >({});

  const handleRefreshAll = async () => {
    if (refreshingAll) return;
    setRefreshingAll(true);
    try {
      const refreshable = accounts.filter(
        (a) =>
          providerConfigs.find((p) => p.provider_id === a.provider_id)
            ?.can_refresh_token,
      );
      setRefreshingIds(new Set(refreshable.map((a) => a.id)));
      const results: Record<string, { success: boolean; error?: string }> = {};
      await Promise.all(
        refreshable.map(async (a) => {
          try {
            results[a.id] = await refreshAccountToken(a.id, a.provider_id);
          } catch (err: any) {
            results[a.id] = { success: false, error: err?.message };
          }
        }),
      );
      setRefreshResults(results);
      setTimeout(() => setRefreshResults({}), 3500);
      await fetchAccounts(pagination.page, pagination.limit, true);
    } finally {
      setRefreshingIds(new Set());
      setRefreshingAll(false);
    }
  };

  return { refreshingAll, refreshingIds, refreshResults, handleRefreshAll };
};