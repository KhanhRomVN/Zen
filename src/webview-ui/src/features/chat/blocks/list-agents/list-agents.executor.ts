/**
 * ------------------------------------------------------------------
 * List Agents Executor
 * ------------------------------------------------------------------
 * Thực thi tool list_agents: liệt kê các agent trong workflow hiện tại
 * kèm model và account đã gán.
 *
 * Main features:
 * - execute() : Đọc workflow store và trả về JSON danh sách agent
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Stores ──
import {
  isAgentInCurrentWorkflow,
  useWorkflowStore,
} from "../../stores/workflow.store";

// ── Types ──
import type { ToolExecutor } from "../../types/tool/executor.types";

// ─── Class ──────────────────────────────────────────────────────────────
export class ListAgentsExecutor implements ToolExecutor {
  async execute(): Promise<string | null> {
    const { agents, configs } = useWorkflowStore.getState();
    const items = agents.filter(isAgentInCurrentWorkflow).map((agent) => {
      const config = configs[agent.id];
      return {
        id: agent.id,
        name: agent.name,
        type: agent.type,
        color: agent.color,
        provider_id: config?.model?.providerId ?? null,
        model_id: config?.model?.modelId ?? config?.model?.id ?? null,
        account_id: config?.account?.accountId ?? config?.account?.id ?? null,
        account_email: config?.account?.email ?? null,
      };
    });
    const reserved_ids = agents
      .filter((agent) => !isAgentInCurrentWorkflow(agent))
      .map((agent) => agent.id);
    return `[list_agents] Result:\n${JSON.stringify({ agents: items, reserved_ids })}`;
  }
}