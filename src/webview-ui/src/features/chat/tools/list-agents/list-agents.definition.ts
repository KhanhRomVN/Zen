import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { readOnly } from '../mcp-schema.helpers';
import { parseListAgents } from './list-agents.parser';

export const listAgentsTool = {
  id: TOOL_IDS.LIST_AGENTS,
  mcp: {
    title: 'List Agents',
    description: 'List the agents of the current workspace workflow.',
    inputSchema: { type: 'object', properties: {} },
    annotations: readOnly,
  },
  title: 'LIST AGENTS',
  timeout: TOOL_TIMEOUT.agent,
  doc: {
    description:
      'List all agents with their type (executor/planner/reviewer/runner), name, id and status (idle/working/waiting/blocked). Call it before delegating to see who exists and who is free.',
    examples: [{ params: {}, note: 'no parameters' }],
  },
  parse: parseListAgents,
  loadExecutor: async () =>
    new (await import('./list-agents.executor')).ListAgentsExecutor(),
  loadRenderer: async () =>
    (await import('./list-agents.renderer')).ListAgentsRenderer,
} satisfies ToolDefinition;
