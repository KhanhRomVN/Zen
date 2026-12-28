/**
 * ------------------------------------------------------------------
 * Delete Agent Executor
 * ------------------------------------------------------------------
 * Thực thi tool delete_agent: đóng tab Zen và xóa agent khỏi workflow
 * store. Không cho xóa orchestrator.
 *
 * Main features:
 * - execute()                : Kiểm tra agent_id, đóng tab và xóa agent
 * - CLOSE_AGENT_PANEL_EVENT  : Tên event đóng tab agent
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Stores ──
import { ORCHESTRATOR_META } from "../../agents/agent-metas";
import { ORCHESTRATOR_AGENT } from "../../agents/agent.registry";
import { CLOSE_AGENT_PANEL_EVENT } from "../../constants/agents.constants";
import { useWorkflowStore } from "../../stores/workflow.store";
import { useDeleteAgentConfirmStore } from "../../stores/delete_agent_confirm.store";

// ── Types ──
import type {
  ExecutableToolAction,
  ToolExecutor,
} from "../../types/tool/executor.types";

// ─── Constants ──────────────────────────────────────────────────────────

// ─── Class ──────────────────────────────────────────────────────────────
export class DeleteAgentExecutor implements ToolExecutor {
  async execute(action: ExecutableToolAction): Promise<string | null> {
    const { agent_id, _validationError } = action.params || {};
    const fail = (msg: string) => `[delete_agent] Result: Error - ${msg}`;

    if (_validationError) return fail(_validationError);
    if (!agent_id) return fail("Missing agent_id");
    if (agent_id === ORCHESTRATOR_AGENT.id)
      return fail(`The ${ORCHESTRATOR_META.id} cannot be deleted`);

    const store = useWorkflowStore.getState();
    const agent = store.getAgent(agent_id);
    if (!agent) {
      return fail(
        `Agent '${agent_id}' does not exist. Use list_agents to see existing agents.`,
      );
    }

    const allowed = await useDeleteAgentConfirmStore
      .getState()
      .ask(agent_id, agent.name);
    if (!allowed) return fail(`The user declined deleting agent '${agent_id}'`);

    window.dispatchEvent(
      new CustomEvent(CLOSE_AGENT_PANEL_EVENT, {
        detail: { agentId: agent_id },
      }),
    );
    store.removeAgent(agent_id);

    return `[delete_agent] Result: Deleted ${agent.type} agent '${agent.name}' (id: ${agent_id}) and closed its Zen tab`;
  }
}
