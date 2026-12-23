import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, destructive } from '../mcp-schema.helpers';
import { parseDeleteAgent } from './delete-agent.parser';

export const deleteAgentTool = {
  id: TOOL_IDS.DELETE_AGENT,
  mcp: {
    title: 'Delete Agent',
    description: 'Delete an agent and close its Zen tab. The orchestrator cannot be deleted.',
    inputSchema: {
      type: 'object',
      properties: { agent_id: str('Agent id') },
      required: ['agent_id'],
    },
    annotations: destructive,
  },
  title: 'DELETE AGENT',
  timeout: TOOL_TIMEOUT.agent,
  doc: {
    description:
      'Delete a sub-agent by agent_id (the id shown by list_agents). Its pending work is cancelled and its reply will not arrive. The orchestrator cannot be deleted. Required: agent_id.',
    examples: [
      {
        params: { agent_id: 'task_planner' },
        note: "delete the agent with id 'task_planner'",
      },
    ],
  },
  parse: parseDeleteAgent,
  loadExecutor: async () =>
    new (await import('./delete-agent.executor')).DeleteAgentExecutor(),
  loadRenderer: async () =>
    (await import('./delete-agent.renderer')).DeleteAgentRenderer,
} satisfies ToolDefinition;
