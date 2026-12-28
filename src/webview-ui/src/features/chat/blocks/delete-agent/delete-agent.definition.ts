import { UserMinus } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../types/tool/tool-definition';
import { parseDeleteAgent } from './delete-agent.parser';

export const deleteAgentTool = {
  id: 'delete_agent' as const,
  icon: { Icon: UserMinus, color: '#f14c4c' },
  mcp: {
    title: 'Delete Agent',
    description: `Delete an agent and close its Zen tab. The orchestrator cannot be deleted.`,
    inputSchema: {
      type: 'object',
      properties: { agent_id: { type: 'string', description: 'Agent id' } },
      required: ['agent_id'],
    },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  title: 'DELETE AGENT',
  timeout: TOOL_TIMEOUT.agent,
  doc: {
    description:
      `Delete a sub-agent by agent_id (the id shown by list_agents). Its pending work is cancelled and its reply will not arrive. The orchestrator cannot be deleted. Required: agent_id.`,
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
