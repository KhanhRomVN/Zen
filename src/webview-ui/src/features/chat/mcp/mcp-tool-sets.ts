/**
 * ------------------------------------------------------------------
 * MCP Tool Sets
 * ------------------------------------------------------------------
 * Xác định danh sách tool MCP đang được mở theo chế độ hiện tại:
 * single-agent dùng toàn bộ tool, multi-agent dùng tool theo vai trò
 * của các agent đang mở tab.
 *
 * Main functions:
 * - getActiveMcpToolNames() : Lấy tên các tool MCP đang active
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Stores ──
import { useWorkflowStore } from "../stores/workflow.store";

// ── Utils ──
import { ROLE_TOOLS, SINGLE_AGENT_TOOLS } from "../agents/agent.registry";
import type { AgentType } from "../types/agent/agents.types";

// ─── Functions ──────────────────────────────────────────────────────────
const getModeMcpToolNames = (): string[] => {
  const { openAgentIds, getAgent } = useWorkflowStore.getState();
  if (openAgentIds.length === 0) return SINGLE_AGENT_TOOLS;
  const names = new Set<string>();
  for (const id of openAgentIds) {
    const role = getAgent(id)?.type ?? id;
    (ROLE_TOOLS[role as AgentType] ?? []).forEach((name) => names.add(name));
  }
  return names.size > 0 ? Array.from(names) : SINGLE_AGENT_TOOLS;
};

export const getActiveMcpToolNames = (): string[] => getModeMcpToolNames();
