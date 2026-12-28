/**
 * ------------------------------------------------------------------
 * Send Message Executor
 * ------------------------------------------------------------------
 * Thực thi tool send_message: chuyển tin nhắn từ agent hiện tại tới
 * agent đích qua workflow store, hỗ trợ gửi trễ.
 *
 * Main features:
 * - execute() : Kiểm tra agent đích, tab đang mở và gửi hoặc hẹn giờ gửi
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Stores ──
import { ORCHESTRATOR_AGENT, normalizeAgentId } from "../../agents/agent.registry";
import {
  isAgentInCurrentWorkflow,
  useWorkflowStore,
} from "../../stores/workflow.store";

// ── Types ──
import type {
  ExecutableToolAction,
  ExecutorContext,
  ExecutorOptions,
  ToolExecutor,
} from "../../types/tool/executor.types";

// ─── Class ──────────────────────────────────────────────────────────────
export class SendMessageExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    _options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { agent_id: rawAgentId, message, _validationError } = action.params || {};
    const agent_id = normalizeAgentId(rawAgentId);
    const fail = (msg: string) => `[send_message] Result: Error - ${msg}`;

    if (_validationError) return fail(_validationError);
    if (!agent_id || !message) return fail("Missing agent_id or message");

    const store = useWorkflowStore.getState();
    const target = store.getAgent(agent_id);
    if (!target) {
      return fail(
        `Agent '${agent_id}' does not exist. Create it first with create_agent.`,
      );
    }

    const from = context.workflowAgentId ?? ORCHESTRATOR_AGENT.id;
    if (agent_id === from)
      return fail("An agent cannot send a message to itself");

    const tabOpen =
      agent_id === ORCHESTRATOR_AGENT.id
        ? store.openAgentIds.includes(agent_id)
        : isAgentInCurrentWorkflow(target) &&
          store.openAgentIds.includes(agent_id);
    if (!tabOpen) {
      return fail(
        `The Zen tab of agent '${agent_id}' is not open, so the message was not delivered. Ask the user to reopen it${agent_id === ORCHESTRATOR_AGENT.id ? "" : " or create the agent again with create_agent"}.`,
      );
    }

    const delay = Math.min(Number(action.params?.delay_seconds) || 0, 600);
    if (delay > 0) {
      // ASSUMED: the timer lives in memory only, so a webview reload drops the scheduled message
      setTimeout(() => {
        const latest = useWorkflowStore.getState();
        if (latest.getAgent(agent_id)) latest.deliver(from, agent_id, message);
      }, delay * 1000);
      return `[send_message to '${agent_id}'] Result: Message scheduled, it will be delivered in ${delay} seconds`;
    }

    store.deliver(from, agent_id, message);
    return `[send_message to '${agent_id}'] Result: Message sent successfully (${message.length} characters)`;
  }
}
