/**
 * ------------------------------------------------------------------
 * Agent Constants
 * ------------------------------------------------------------------
 * Hằng số hiển thị và định danh mặc định của các agent trong workflow
 * đa agent. Kiểu dữ liệu dùng chung nằm ở types/agents.types.ts.
 *
 * Main constants:
 * - PRIMARY_AGENT      : Agent đầu não của workflow
 * - isPrimaryAgent()   : Kiểm tra một id có phải agent đầu não
 * - AGENT_TYPE_COLORS  : Màu theo loại agent
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { AgentType } from '../types/agent/agents.types';
// ── Agents ──
import { ORCHESTRATOR_AGENT } from '../agents/orchestrator/ui/agent';
// ── Agent colors ──
import { ORCHESTRATOR_COLOR } from '../agents/orchestrator/ui/color';
import { PLANNER_COLOR } from '../agents/planner/ui/color';
import { EXECUTOR_COLOR } from '../agents/executor/ui/color';
import { REVIEWER_COLOR } from '../agents/reviewer/ui/color';
import { RUNNER_COLOR } from '../agents/runner/ui/color';

// ─── Constants ──────────────────────────────────────────────────────────
export const PRIMARY_AGENT = ORCHESTRATOR_AGENT;

export const isPrimaryAgent = (agentId?: string | null): boolean => agentId === PRIMARY_AGENT.id;

export const AGENT_TYPE_COLORS: Record<AgentType, string> = {
  orchestrator: ORCHESTRATOR_COLOR,
  planner: PLANNER_COLOR,
  executor: EXECUTOR_COLOR,
  reviewer: REVIEWER_COLOR,
  runner: RUNNER_COLOR,
};

export const OPEN_AGENT_PANEL_EVENT = 'zen:open-agent-panel';
export const FOCUS_AGENT_PANEL_EVENT = 'zen:focus-agent-panel';
export const CLOSE_AGENT_PANEL_EVENT = 'zen:close-agent-panel';
