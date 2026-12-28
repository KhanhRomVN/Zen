/**
 * ------------------------------------------------------------------
 * Agent Scope Context
 * ------------------------------------------------------------------
 * React context cho biết agent nào đang sở hữu cây UI hiện tại và agent
 * đó có đang active hay không. Dùng để các component/hook trong chat
 * và composer biết mình thuộc orchestrator hay sub-agent.
 *
 * Main features:
 * - AgentScopeContext : Context chứa agentId và isActive
 * - useAgentScope()   : Hook đọc scope hiện tại
 * - isSubAgentScope() : Kiểm tra scope có phải của sub-agent không
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { ORCHESTRATOR_AGENT } from "../agents/agent.registry";
import { createContext, useContext } from "react";

// ─── Interfaces ─────────────────────────────────────────────────────────
export interface AgentScope {
  agentId: string | null;
  isActive: boolean;
}

// ─── Context ────────────────────────────────────────────────────────────
export const AgentScopeContext = createContext<AgentScope>({
  agentId: null,
  isActive: true,
});

// ─── Hook ───────────────────────────────────────────────────────────────
export const useAgentScope = () => useContext(AgentScopeContext);

// ─── Functions ──────────────────────────────────────────────────────────
export const isSubAgentScope = (scope: AgentScope) =>
  !!scope.agentId && scope.agentId !== ORCHESTRATOR_AGENT.id;
