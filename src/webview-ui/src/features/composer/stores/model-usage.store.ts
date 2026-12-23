import type { DbFetch } from '@/shared/hooks/useDbFetch';

export type ModelUsage = Record<string, number>;

export const fetchModelUsage = async (dbFetch: DbFetch): Promise<ModelUsage> => {
  const res = await dbFetch('/v1/stats/most-used');
  const result = await res.json();
  if (!result.success) throw new Error(result.error ?? `HTTP ${res.status}`);
  return Object.fromEntries(
    result.data.map((row: { provider_id: string; model_id: string; requests: number }) => [
      `${row.provider_id}/${row.model_id}`,
      Number(row.requests),
    ]),
  );
};