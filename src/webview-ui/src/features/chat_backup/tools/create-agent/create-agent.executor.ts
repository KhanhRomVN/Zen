import type { ToolExecutor } from '../../types/executor.types';
import { isAgentInCurrentWorkflow, useWorkflowStore } from '../../stores/workflow.store';
import { AGENT_TYPE_COLORS, type AgentType } from '../../types/agents.types';

export const OPEN_AGENT_PANEL_EVENT = 'zen:open-agent-panel';
export const FOCUS_AGENT_PANEL_EVENT = 'zen:focus-agent-panel';
const OPEN_AGENT_PANEL_TIMEOUT_MS = 8000;

const openAgentPanel = (agentId: string, title: string) =>
  new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), OPEN_AGENT_PANEL_TIMEOUT_MS);
    window.dispatchEvent(
      new CustomEvent(OPEN_AGENT_PANEL_EVENT, {
        detail: {
          agentId,
          title,
          done: (ok: boolean) => {
            clearTimeout(timer);
            resolve(ok);
          },
        },
      }),
    );
  });

export class CreateAgentExecutor implements ToolExecutor {
  async execute(action: any): Promise<string | null> {
    const p = action.params || {};
    const fail = (msg: string) => `[create_agent] Result: Error - ${msg}`;

    if (p._validationError) return fail(p._validationError);
    const { agent_id, agent_type, agent_name } = p;
    if (!agent_id || !agent_type || !agent_name) {
      return fail(
        `Missing required fields (type: ${agent_type}, name: ${agent_name}, id: ${agent_id})`,
      );
    }

    const store = useWorkflowStore.getState();
    const existing = store.getAgent(agent_id);
    if (existing) {
      if (isAgentInCurrentWorkflow(existing)) {
        return fail(`Agent with id '${agent_id}' already exists`);
      }
      store.removeAgent(agent_id);
    }

    const typeLabel = `${agent_type.charAt(0).toUpperCase()}${agent_type.slice(1)}`;
    store.addAgent({
      id: agent_id,
      name: agent_name,
      title: `${typeLabel} agent`,
      type: agent_type as AgentType,
      color: AGENT_TYPE_COLORS[agent_type as AgentType] ?? '#A78BFA',
    });

    if (p.provider_id && p.model_id && p.account_id) {
      store.setModel(agent_id, {
        providerId: p.provider_id,
        modelId: p.model_id,
        id: p.model_id,
        name: p.model_id,
      });
      store.setAccount(agent_id, {
        id: p.account_id,
        provider_id: p.provider_id,
        email: p.account_email,
      });
    }

    const opened = await openAgentPanel(agent_id, `${typeLabel} - ${agent_name}`);
    if (!opened) {
      store.removeAgent(agent_id);
      return fail(
        `Failed to open Zen tab for ${agent_type} agent '${agent_name}' (id: ${agent_id})`,
      );
    }
    store.markAgentOpen(agent_id);

    const modelInfo =
      p.provider_id && p.model_id && p.account_id
        ? ` with ${p.provider_id}/${p.model_id} (account: ${p.account_id}${p.account_email ? `, email: ${p.account_email}` : ''})`
        : ". Model and account are not set yet; the user will choose them in the agent's tab. Do not retry create_agent.";
    return `[create_agent] Result: Created ${agent_type} agent '${agent_name}' (id: ${agent_id})${modelInfo}`;
  }
}
