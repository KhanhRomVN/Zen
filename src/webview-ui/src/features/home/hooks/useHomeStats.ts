import { useEffect, useState } from "react";
import { getFaviconUrl } from "@/shared/utils/favicon.util";
import { useSettings } from "@/context/SettingsContext";
import { useBackendConnection } from "@/context/BackendConnectionContext";
import {
  useStatsPeriod,
  readCachedPeriodState,
  readStatsSnapshot,
  writeStatsSnapshot,
  readGlobalSnapshot,
  writeGlobalSnapshot,
} from "./useStatsPeriod";

export const useHomeStats = () => {
  const { apiUrl } = useSettings();
  const { isConnected } = useBackendConnection();

  const {
    period: statsPeriod,
    offset: statsOffset,
  } = useStatsPeriod();

  const [initialCache] = useState(() => {
    const p = readCachedPeriodState();
    return {
      stats: readStatsSnapshot(p.period, p.offset),
      global: readGlobalSnapshot(),
    };
  });
  const [todayTokens, setTodayTokens] = useState<number>(
    initialCache.stats?.todayTokens ?? 0,
  );
  const [todayRequests, setTodayRequests] = useState<number>(
    initialCache.stats?.todayRequests ?? 0,
  );
  const [favoriteModel, setFavoriteModel] = useState<string>(
    initialCache.stats?.favoriteModel ?? "—",
  );
  const [totalAccounts, setTotalAccounts] = useState<number>(
    initialCache.global?.totalAccounts ?? 0,
  );
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [modelDistribution, setModelDistribution] = useState<
    {
      model_id: string;
      provider_id: string;
      total_requests: number;
      total_tokens: number;
    }[]
  >(initialCache.stats?.modelDistribution ?? []);
  const [dailyUsage, setDailyUsage] = useState<
    { date: string; requests: number; tokens: number }[]
  >(initialCache.stats?.dailyUsage ?? []);
  const [providerFavicons, setProviderFavicons] = useState<
    Record<string, string>
  >(initialCache.global?.providerFavicons ?? {});

  useEffect(() => {
    const snap = readStatsSnapshot(statsPeriod, statsOffset);
    if (!snap) return;
    setTodayTokens(snap.todayTokens);
    setTodayRequests(snap.todayRequests);
    setFavoriteModel(snap.favoriteModel);
    setModelDistribution(snap.modelDistribution);
    setDailyUsage(snap.dailyUsage);
  }, [statsPeriod, statsOffset]);

  useEffect(() => {
    if (Object.keys(providerFavicons).length === 0) return;
    writeGlobalSnapshot({ totalAccounts, providerFavicons });
  }, [totalAccounts, providerFavicons]);

  useEffect(() => {
    if (!isConnected) return;
    const fetchStats = async () => {
      try {
        const periodParam = statsPeriod === "all" ? "year" : statsPeriod;
        const offsetParam = statsPeriod === "all" ? 0 : statsOffset;

        const statsUrl =
          statsPeriod === "all"
            ? `${apiUrl}/v1/stats?period=year&offset=0`
            : `${apiUrl}/v1/stats?period=${periodParam}&offset=${offsetParam}`;

        const [statsRes, accountsRes, providersRes] = await Promise.all([
          fetch(statsUrl, { headers: {} }),
          fetch(`${apiUrl}/v1/accounts?page=1&limit=1000`, { headers: {} }),
          fetch(`${apiUrl}/v1/providers`, { headers: {} }),
        ]);
        if (statsRes.ok) {
          const stats = await statsRes.json();
          if (stats.success && stats.data) {
            const usage: { requests: number; tokens: number }[] =
              stats.data.usage || [];
            setTodayTokens(
              usage.reduce((s: number, u: any) => s + (u.tokens || 0), 0),
            );
            setTodayRequests(
              usage.reduce((s: number, u: any) => s + (u.requests || 0), 0),
            );
            const models: any[] = (stats.data.models || []).filter(
              (m: any) => m.total_requests > 0,
            );
            setModelDistribution(models.slice(0, 5));
            setDailyUsage(stats.data.usage || []);
            if (models.length > 0) setFavoriteModel(models[0].model_id);
            writeStatsSnapshot(statsPeriod, statsOffset, {
              todayTokens: usage.reduce(
                (s: number, u: any) => s + (u.tokens || 0),
                0,
              ),
              todayRequests: usage.reduce(
                (s: number, u: any) => s + (u.requests || 0),
                0,
              ),
              favoriteModel: models.length > 0 ? models[0].model_id : "—",
              modelDistribution: models.slice(0, 5),
              dailyUsage: stats.data.usage || [],
            });
          }
        }
        if (accountsRes.ok) {
          const accs = await accountsRes.json();
          if (accs.success && accs.data) {
            setTotalAccounts(
              accs.data.total ?? accs.data.accounts?.length ?? 0,
            );
            setAccountsLoaded(true);
          }
        }
        if (providersRes.ok) {
          const prov = await providersRes.json();
          if (prov.success && prov.data) {
            const favicons: Record<string, string> = {};
            prov.data.forEach((p: any) => {
              if (p.provider_id && p.website) {
                favicons[p.provider_id] = getFaviconUrl(p.website);
              }
            });
            setProviderFavicons(favicons);
          }
        }
      } catch {}
    };
    fetchStats();
  }, [apiUrl, statsPeriod, statsOffset, isConnected]);

  return {
    todayTokens,
    todayRequests,
    favoriteModel,
    totalAccounts,
    accountsLoaded,
    modelDistribution,
    dailyUsage,
    providerFavicons,
    statsPeriod,
  };
};