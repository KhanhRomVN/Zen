import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, mutating } from '../mcp-schema.helpers';
import { parseCreateAgent } from './create-agent.parser';

export const createAgentTool = {
  id: TOOL_IDS.CREATE_AGENT,
  mcp: {
    title: 'Create Agent',
    description:
      'Create an agent and open its Zen tab. agent_id must be unique snake_case. provider_id, model_id and account_id are optional but must be given together.',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: str('Unique snake_case id'),
        agent_type: str('Agent type (e.g. executor, planner)'),
        agent_name: str('Display name'),
        provider_id: str('Provider id (optional)'),
        model_id: str('Model id (optional)'),
        account_id: str('Account id (optional)'),
        account_email: str('Account email (optional)'),
      },
      required: ['agent_id', 'agent_type', 'agent_name'],
    },
    annotations: mutating,
  },
  title: 'CREATE AGENT',
  timeout: TOOL_TIMEOUT.create,
  doc: {
    description:
      "Create an agent. Required: agent_id (unique snake_case identifier: lowercase letters, digits and underscores, starting with a letter), agent_type (executor|planner|reviewer|runner) and agent_name (human-readable); nothing else. Choose an agent_id that is not used by any agent in list_agents; send_message and delete_agent address the agent by this id. The agent only becomes available in a later turn: end the turn right after this call with NO text after it (no markdown, no 'agent created' message: the agent does not exist yet and the result arrives next turn), then confirm with list_agents before send_message.",
    examples: [
      {
        params: {
          agent_id: 'code_writer',
          agent_type: 'executor',
          agent_name: 'Code Writer',
        },
        note: "create an executor named 'Code Writer' with id 'code_writer'",
      },
      {
        params: {
          agent_id: 'task_planner',
          agent_type: 'planner',
          agent_name: 'Task Planner',
        },
        note: "create a planner named 'Task Planner' with id 'task_planner'",
      },
    ],
  },
  parse: parseCreateAgent,
  loadExecutor: async () =>
    new (await import('./create-agent.executor')).CreateAgentExecutor(),
  loadRenderer: async () =>
    (await import('./create-agent.renderer')).CreateAgentRenderer,
} satisfies ToolDefinition;
