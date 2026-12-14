import { useWorkflowStore } from '../stores/workflow.store';
import { TOOL_DOCS } from '../prompts/code/tools-reference';
import { ORCHESTRATOR_TOOLS } from '../prompts/orchestrator/tools-reference';
import { PLANNER_TOOLS } from '../prompts/planner/tools-reference';
import { REVIEWER_TOOLS } from '../prompts/reviewer/tools-reference';
import { TESTER_TOOLS } from '../prompts/tester/tools-reference';
import { EXECUTOR_TOOLS } from '../prompts/executor/tools-list';

const SINGLE_AGENT_TOOLS: string[] = TOOL_DOCS.map((doc) => doc[0]);

const ROLE_TOOLS: Record<string, readonly string[]> = {
  orchestrator: ORCHESTRATOR_TOOLS,
  planner: PLANNER_TOOLS,
  executor: EXECUTOR_TOOLS,
  reviewer: REVIEWER_TOOLS,
  tester: TESTER_TOOLS,
};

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
