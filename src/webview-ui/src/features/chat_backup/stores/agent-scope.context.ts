import { createContext, useContext } from "react";

export interface AgentScope {
  agentId: string | null;
  isActive: boolean;
}

export const AgentScopeContext = createContext<AgentScope>({
  agentId: null,
  isActive: true,
});

export const useAgentScope = () => useContext(AgentScopeContext);

export const isSubAgentScope = (scope: AgentScope) =>
  !!scope.agentId && scope.agentId !== "orchestrator";