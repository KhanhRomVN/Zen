import * as React from "react";
import {
  cacheGet,
  cacheSet,
  providersKey,
} from "../stores/provider-model-cache.store";
import type { useDbFetch } from "@/shared/hooks/useDbFetch";

type Args = {
  dbFetch: ReturnType<typeof useDbFetch>;
  showModelDrawer: boolean;
};

export const useProviders = ({ dbFetch, showModelDrawer }: Args) => {
    const [providers, setProviders] = React.useState<any[]>([]);
    const [isLoadingProviders, setIsLoadingProviders] = React.useState(false);

    const providersScope = "default";

    const fetchProviders = React.useCallback(
      async (force = false) => {
        const cacheKey = providersKey(providersScope);
        const cached = cacheGet<any[]>(cacheKey);
        if (cached) setProviders(cached);
        try {
          if (!cached || force === true) setIsLoadingProviders(true);
          const response = await dbFetch(`/v1/providers`);
          const result = await response.json();
          if (result.success) {
            const enabled = result.data.filter((p: any) => p.is_enabled);
            cacheSet(cacheKey, enabled);
            setProviders(enabled);
          }
        } catch (error) {
          // console.error("Failed to fetch providers:", error);
        } finally {
          setIsLoadingProviders(false);
        }
      },
      [dbFetch, providersScope],
    );

    const refreshProviders = React.useCallback(async () => {
      try {
        // Invalidate cache trước để force re-fetch models từ upstream
        await dbFetch(`/v1/providers/cache/clear`, { method: "POST" });
      } catch {
        // non-fatal
      }
      await fetchProviders(true);
    }, [dbFetch, fetchProviders]);

    // Initial fetch
    React.useEffect(() => {
      fetchProviders();
    }, [fetchProviders]);

    // Re-fetch providers every time the model drawer opens so stale data
    // (e.g. "No accounts" after user just added an account) is never shown.
    React.useEffect(() => {
      if (showModelDrawer) {
        fetchProviders();
      }
    }, [showModelDrawer, fetchProviders]);
    return {
      providers,
      setProviders,
      isLoadingProviders,
      fetchProviders,
      refreshProviders,
      providersScope,
    };
};
