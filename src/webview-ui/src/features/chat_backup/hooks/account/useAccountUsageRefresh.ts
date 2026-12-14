import { useCallback, useEffect, useRef } from "react";

interface UseAccountUsageRefreshOptions {
  accountId: string | undefined;
  backendApiUrl: string | null | undefined;
  isStreaming: boolean;
  setCurrentAccount: (updater: (prev: any) => any) => void;
}

export const useAccountUsageRefresh = ({
  accountId,
  backendApiUrl,
  isStreaming,
  setCurrentAccount,
}: UseAccountUsageRefreshOptions): void => {
  const accountIdRef = useRef(accountId);
  accountIdRef.current = accountId;
  const backendApiUrlRef = useRef(backendApiUrl);
  backendApiUrlRef.current = backendApiUrl;
  const setCurrentAccountRef = useRef(setCurrentAccount);
  setCurrentAccountRef.current = setCurrentAccount;
  const isStreamingRef = useRef(isStreaming);

  const fetchAccountStats = useCallback(() => {
    const url = backendApiUrlRef.current;
    const id = accountIdRef.current;
    if (!id || !url) return;
    let cancelled = false;

    Promise.all([
      fetch(`${url}/v1/accounts?limit=1&page=1`).then((r) => r.json()),
      fetch(`${url}/v1/stats?period=day&account_id=${id}`).then((r) =>
        r.json(),
      ),
    ])
      .then(([accountsResult, statsResult]) => {
        if (cancelled) return;
        const updates: Record<string, any> = {};

        if (accountsResult?.success && accountsResult.data?.accounts) {
          const fetched = accountsResult.data.accounts.find(
            (a: any) => a.id === id,
          );
          if (fetched) {
            updates.usage = fetched.usage ?? null;
            updates.reset_usage_at = fetched.reset_usage_at ?? null;
          }
        }

        if (statsResult?.success && statsResult.data) {
          const usageArr = statsResult.data.usage ?? [];
          updates.period_requests = usageArr.reduce(
            (s: number, e: any) => s + (e.requests || 0),
            0,
          );
          updates.period_tokens = usageArr.reduce(
            (s: number, e: any) => s + (e.tokens || 0),
            0,
          );

          if (statsResult.data.accounts?.length) {
            const stat = statsResult.data.accounts.find((s: any) => s.id === id);
            if (stat) {
              updates.total_requests = stat.total_requests ?? null;
              updates.successful_requests = stat.successful_requests ?? null;
              updates.total_tokens = stat.total_tokens ?? null;
            }
          }
        }

        if (Object.keys(updates).length > 0) {
          setCurrentAccountRef.current((prev: any) => ({ ...prev, ...updates }));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!accountId || !backendApiUrlRef.current) return;
    return fetchAccountStats();
  }, [accountId, fetchAccountStats]);

  useEffect(() => {
    const prev = isStreamingRef.current;
    isStreamingRef.current = isStreaming;
    if (prev === true && isStreaming === false) {
      fetchAccountStats();
    }
  }, [isStreaming, fetchAccountStats]);
};