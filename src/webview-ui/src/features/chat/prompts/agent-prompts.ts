import type { AgentType } from "../types/agent/agents.types";

import { buildOrchestratorPrompt } from "../agents/orchestrator";
import { buildPlannerPrompt } from "../agents/planner";
import { buildExecutorPrompt } from "../agents/executor";
import { buildReviewerPrompt } from "../agents/reviewer";

import { buildRunnerPrompt } from "../agents/runner";

export interface AgentPromptDescriptor {
  buildPrompt: (config: any) => string;
}

export const AGENT_PROMPTS: Record<AgentType, AgentPromptDescriptor> = {
  orchestrator: {
    buildPrompt: buildOrchestratorPrompt,
  },

  planner: {
    buildPrompt: buildPlannerPrompt,
  },
  executor: {
    buildPrompt: buildExecutorPrompt,
  },
  reviewer: {
    buildPrompt: buildReviewerPrompt,
  },
  runner: {
    buildPrompt: buildRunnerPrompt,
  },
};

export const isWorkflowAgentId = (id: string): id is AgentType =>
  Object.prototype.hasOwnProperty.call(AGENT_PROMPTS, id);

export const buildAgentPrompt = (id: AgentType, config: any): string =>
  AGENT_PROMPTS[id].buildPrompt(config);
