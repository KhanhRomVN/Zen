import type { AgentType, WorkflowAgent } from "../types/agent/agents.types";
import { createElement, lazy, Suspense, type ComponentProps } from "react";
import type { ReceiveMessageRow as ReceiveMessageRowType } from "../blocks/receive-message/receive-message.renderer";

export { ROLE_TOOLS, SINGLE_AGENT_TOOLS } from "./shared/tools/role-tools";
export { formatSkillsSection } from "./shared/sections/skills-section";
export {
  needsHandoffReminder,
  buildHandoffReminder,
  buildErrorReport,
} from "../utils/handoff.util";
export type { McpEndpointInfo } from "../types/agent/prompt.types";
export { combinePromptsForMode } from "./prompts/standard/code";
export type {
  SystemPromptMode,
  PromptLengthMode,
  SystemInfo,
} from "./prompts/standard/code";

// Lazy: a static re-export creates an import cycle through workflow.store
const LazyReceiveMessageRow = lazy(async () => ({
  default: (await import("../blocks/receive-message/receive-message.renderer"))
    .ReceiveMessageRow,
}));

export const ReceiveMessageRow = (
  props: ComponentProps<typeof ReceiveMessageRowType>,
) =>
  createElement(
    Suspense,
    { fallback: null },
    createElement(LazyReceiveMessageRow, props),
  );

export interface AgentDescriptor {
  color: string;
  skipSkills?: boolean;
  isOrchestrator?: boolean;
  buildPrompt: (config: any) => string;
}

declare const require: {
  context(
    dir: string,
    deep: boolean,
    filter: RegExp,
  ): { keys(): string[]; (key: string): any };
};

interface Workflow {
  id: string;
  name: string;
  shortDesc: string;
  color: string;
  icon: import("lucide-react").LucideIcon;
  order?: number;
  entryAgentId: string;
  agents: Record<string, AgentDescriptor & { id: string; name: string }>;
}

const workflowModules = require.context(
  "./prompts",
  true,
  /^\.\/[^/]+\/index\.ts$/,
);

const ALL_WORKFLOWS: Workflow[] = workflowModules
  .keys()
  .map((key) => workflowModules(key).default)
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

export const WORKFLOWS: Record<string, Workflow> = Object.fromEntries(
  ALL_WORKFLOWS.map((workflow) => [workflow.id, workflow]),
);

export type WorkflowModeId = string;

export const WORKFLOW_MODES = ALL_WORKFLOWS.map((workflow) => ({
  id: workflow.id,
  name: workflow.name,
  shortDesc: workflow.shortDesc,
  color: workflow.color,
  icon: workflow.icon,
  agents: Object.values(workflow.agents).map((agent) => agent.name),
}));

const isTeam = (workflow: Workflow) => Object.keys(workflow.agents).length > 1;

// A one-agent mode runs as a plain chat, so it has no entry agent tab
export const getEntryAgentId = (
  modeId: WorkflowModeId = "standard",
): AgentType | null => {
  const workflow = WORKFLOWS[modeId];
  return workflow && isTeam(workflow) ? workflow.entryAgentId : null;
};

const TEAM_WORKFLOWS = ALL_WORKFLOWS.filter(isTeam);

for (const { id, entryAgentId, agents } of TEAM_WORKFLOWS) {
  const leaders = Object.values(agents).filter((a) => a.isOrchestrator);
  if (leaders.length !== 1 || leaders[0].id !== entryAgentId) {
    throw new Error(
      `Workflow ${id} needs exactly one isOrchestrator agent as entryAgentId`,
    );
  }
}

// Agent ids must be unique across workflows: conversations store only the agent id
export const AGENT_REGISTRY: Record<AgentType, AgentDescriptor> = {};
for (const { agents } of TEAM_WORKFLOWS) {
  for (const [id, agent] of Object.entries(agents)) {
    if (AGENT_REGISTRY[id]) throw new Error(`Duplicate agent id: ${id}`);
    AGENT_REGISTRY[id] = agent;
  }
}

// ASSUMED: the first team workflow owns the single orchestrator of the UI
const ORCHESTRATOR_META =
  TEAM_WORKFLOWS[0].agents[TEAM_WORKFLOWS[0].entryAgentId];

export const ORCHESTRATOR_AGENT: WorkflowAgent = {
  id: ORCHESTRATOR_META.id,
  name: ORCHESTRATOR_META.name,
  color: ORCHESTRATOR_META.color,
  type: ORCHESTRATOR_META.id,
};

// Data saved before the rename still uses "leader"
export const normalizeAgentId = <T extends string | null | undefined>(id: T) =>
  id === "leader" ? ORCHESTRATOR_AGENT.id : id;

export const isOrchestratorAgent = (agentId?: string | null): boolean =>
  normalizeAgentId(agentId) === ORCHESTRATOR_AGENT.id;

export const isWorkflowAgentId = (id: string): id is AgentType =>
  Object.prototype.hasOwnProperty.call(AGENT_REGISTRY, id);

export const buildAgentPrompt = (id: AgentType, config: any): string =>
  AGENT_REGISTRY[id].buildPrompt(config);
