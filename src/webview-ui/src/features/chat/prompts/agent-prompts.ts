import type { ZenModuleCapabilities } from "../types/zen_module.types";
import type { AgentType } from "../types/agents.types";

import { buildOrchestratorPrompt } from "./orchestrator";
import { buildPlannerPrompt } from "./planner";
import { buildExecutorPrompt } from "./executor";
import { buildReviewerPrompt } from "./reviewer";

import { CAPABILITIES as ORCHESTRATOR_CAPABILITIES } from "./orchestrator/config";
import { CAPABILITIES as PLANNER_CAPABILITIES } from "./planner/config";
import { CAPABILITIES as EXECUTOR_CAPABILITIES } from "./executor/config";
import { CAPABILITIES as REVIEWER_CAPABILITIES } from "./reviewer/config";
import { buildRunnerPrompt } from "./runner";
import { CAPABILITIES as RUNNER_CAPABILITIES } from "./runner/config";

export interface AgentPromptDescriptor {
  getCapabilities: () => ZenModuleCapabilities;
  buildPrompt: (config: any) => string;
}

export const AGENT_PROMPTS: Record<AgentType, AgentPromptDescriptor> = {
  orchestrator: {
    getCapabilities: () => ORCHESTRATOR_CAPABILITIES,
    buildPrompt: buildOrchestratorPrompt,
  },

  planner: {
    getCapabilities: () => PLANNER_CAPABILITIES,
    buildPrompt: buildPlannerPrompt,
  },
  executor: {
    getCapabilities: () => EXECUTOR_CAPABILITIES,
    buildPrompt: buildExecutorPrompt,
  },
  reviewer: {
    getCapabilities: () => REVIEWER_CAPABILITIES,
    buildPrompt: buildReviewerPrompt,
  },
  runner: {
    getCapabilities: () => RUNNER_CAPABILITIES,
    buildPrompt: buildRunnerPrompt,
  },
};

export const isWorkflowAgentId = (id: string): id is AgentType =>
  Object.prototype.hasOwnProperty.call(AGENT_PROMPTS, id);

export const buildAgentPrompt = (id: AgentType, config: any): string =>
  AGENT_PROMPTS[id].buildPrompt(config);

export const getAgentCapabilities = (id: AgentType): ZenModuleCapabilities =>
  AGENT_PROMPTS[id].getCapabilities();