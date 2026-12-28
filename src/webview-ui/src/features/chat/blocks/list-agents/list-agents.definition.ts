import { SUB_AGENT_IDS } from "../../agents/agent-metas";
import { Users } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../types/tool/tool-definition';
import { parseListAgents } from './list-agents.parser';

export const listAgentsTool = {
  id: 'list_agents' as const,
  icon: { Icon: Users, color: '#a78bfa' },
  mcp: {
    title: 'List Agents',
    description: 'List the agents of the current workspace workflow.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'LIST AGENTS',
  timeout: TOOL_TIMEOUT.agent,
  doc: {
    description:
      `List all agents with their type (${SUB_AGENT_IDS.join("/")}), name, id and status (idle/working/waiting/blocked). Call it before delegating to see who exists and who is free.`,
    examples: [{ params: {}, note: 'no parameters' }],
  },
  parse: parseListAgents,
  loadExecutor: async () =>
    new (await import('./list-agents.executor')).ListAgentsExecutor(),
  loadRenderer: async () =>
    (await import('./list-agents.renderer')).ListAgentsRenderer,
} satisfies ToolDefinition;
