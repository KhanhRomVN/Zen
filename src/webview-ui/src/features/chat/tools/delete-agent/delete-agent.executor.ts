import type { ToolExecutor } from "../../types/executor.types";
import { useWorkflowStore } from "../../stores/workflow.store";

export const CLOSE_AGENT_PANEL_EVENT = "zen:close-agent-panel";

export class DeleteAgentExecutor implements ToolExecutor {
  async execute(action: any): Promise<string | null> {
    const { agent_id, _validationError } = action.params || {};
    const fail = (msg: string) => `[delete_agent] Result: Error - ${msg}`;

    if (_validationError) return fail(_validationError);
    if (!agent_id) return fail("Missing agent_id");
    if (agent_id === "orchestrator") return fail("The orchestrator cannot be deleted");

    const store = useWorkflowStore.getState();
    const agent = store.getAgent(agent_id);
    if (!agent) {
      return fail(`Agent '${agent_id}' does not exist. Use list_agents to see existing agents.`);
    }

    window.dispatchEvent(
      new CustomEvent(CLOSE_AGENT_PANEL_EVENT, { detail: { agentId: agent_id } }),
    );
    store.removeAgent(agent_id);

    return `[delete_agent] Result: Deleted ${agent.type} agent '${agent.name}' (id: ${agent_id}) and closed its Zen tab`;
  }
}