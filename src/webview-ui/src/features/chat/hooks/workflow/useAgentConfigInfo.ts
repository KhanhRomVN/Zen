/**
 * ------------------------------------------------------------------
 * useAgentConfigInfo
 * ------------------------------------------------------------------
 * Đọc cấu hình của một agent từ workflow store.
 *
 * Main functions:
 * - useAgentConfigInfo() : Trả về providerId, modelId, email
 * ------------------------------------------------------------------
 */

import {
  EMPTY_AGENT_CONFIG,
  useWorkflowStore,
} from "../../stores/workflow.store";


/** Lấy provider/model/email đã cấu hình của một agent từ workflow store. */
export const useAgentConfigInfo = (agentId: string) => {
  const config = useWorkflowStore((s) => s.configs[agentId] ?? EMPTY_AGENT_CONFIG);
  return {
    providerId: (config.model?.providerId ?? config.model?.provider_id ?? null) as
      | string
      | null,
    modelId: (config.model?.modelId ?? config.model?.id ?? null) as string | null,
    email: (config.account?.email ?? null) as string | null,
  };
};