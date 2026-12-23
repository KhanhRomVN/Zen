/**
 * ------------------------------------------------------------------
 * Create Agent Executor
 * ------------------------------------------------------------------
 * Thực thi tool create_agent: thêm agent vào workflow store, gán model
 * và account nếu có, rồi mở tab Zen cho agent.
 *
 * Main features:
 * - execute()            : Tạo agent và mở tab Zen
 * - OPEN_AGENT_PANEL_EVENT / FOCUS_AGENT_PANEL_EVENT : Tên event điều khiển tab agent
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Stores ──
import { useWorkflowStore } from '../../stores/workflow.store';

// ── Types ──
import type { ExecutableToolAction, ToolExecutor } from '../../types/tool/executor.types';
import type { AgentType } from '../../types/agent/agents.types';
import { AGENT_TYPE_COLORS, OPEN_AGENT_PANEL_EVENT } from '../../constants/agents.constants';

// ─── Constants ──────────────────────────────────────────────────────────
const OPEN_AGENT_PANEL_TIMEOUT_MS = 8000;

// ─── Functions ──────────────────────────────────────────────────────────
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
  async execute(action: ExecutableToolAction): Promise<string | null> {
    const p = action.params || {};
    const fail = (msg: string) => `[create_agent] Result: Error - ${msg}`;

    if (p._validationError) return fail(p._validationError);
    const { agent_id, agent_type, agent_name } = p;
    if (!agent_id || !agent_type || !agent_name) {
      return fail(
        `Missing required fields (type: ${agent_type}, name: ${agent_name}, id: ${agent_id})`,
      );
    }

    if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(String(agent_id))) {
      return fail(`agent_id '${agent_id}' must be snake_case.`);
    }
    if (!['executor', 'planner', 'reviewer', 'runner'].includes(String(agent_type))) {
      return fail(`agent_type '${agent_type}' must be one of executor, planner, reviewer, runner.`);
    }

    const store = useWorkflowStore.getState();
    if (store.getAgent(agent_id)) {
      return fail(`Agent id '${agent_id}' is already taken. Choose a different agent_id.`);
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
