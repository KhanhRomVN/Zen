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
import { useWorkflowStore } from '../stores/workflow.store';

// ── Utils ──
import { TOOL_DOCS } from '../tools/tool-docs';
import { ORCHESTRATOR_TOOLS } from '../agents/orchestrator/prompt/tools-reference';
import { PLANNER_TOOLS } from '../agents/planner/prompt/tools-reference';
import { REVIEWER_TOOLS } from '../agents/reviewer/prompt/tools-reference';
import { EXECUTOR_TOOLS } from '../agents/executor/prompt/tools-list';
import { RUNNER_TOOLS } from '../agents/runner';

// ─── Constants ──────────────────────────────────────────────────────────
const SINGLE_AGENT_TOOLS: string[] = TOOL_DOCS.map((doc) => doc[0]);

const ROLE_TOOLS: Record<string, readonly string[]> = {
  orchestrator: ORCHESTRATOR_TOOLS,
  planner: PLANNER_TOOLS,
  executor: EXECUTOR_TOOLS,
  reviewer: REVIEWER_TOOLS,
  runner: RUNNER_TOOLS,
};

// ─── Functions ──────────────────────────────────────────────────────────
const getModeMcpToolNames = (): string[] => {
  const { openAgentIds, getAgent } = useWorkflowStore.getState();
  if (openAgentIds.length === 0) return SINGLE_AGENT_TOOLS;
  const names = new Set<string>();
  for (const id of openAgentIds) {
    const role = getAgent(id)?.type ?? id;
    (ROLE_TOOLS[role] ?? []).forEach((name) => names.add(name));
  }
  return names.size > 0 ? Array.from(names) : SINGLE_AGENT_TOOLS;
};

// read_skill luôn bật: skill là mặc định, không còn toggle
export const getActiveMcpToolNames = (): string[] => getModeMcpToolNames();
