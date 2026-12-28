/**
 * ------------------------------------------------------------------
 * useAgentWorkflowSync
 * ------------------------------------------------------------------
 * Đồng bộ trạng thái của một tab agent vào workflow store.
 *
 * Main functions:
 * - useOrchestratorConversationSync() : Đồng bộ conversation và model của orchestrator
 * - useAgentConversationSync()        : Đồng bộ chat conversation của sub-agent
 * - useAgentStatsSync()               : Đồng bộ token và số message
 * - useAgentActivitySync()            : Đồng bộ trạng thái hoạt động
 * - useAgentTabPresence()             : Đánh dấu tab agent đang mở
 * ------------------------------------------------------------------
 */

import { useEffect } from "react";
import { ORCHESTRATOR_AGENT } from "../../agents/agent.registry";
import { getToolDef, getToolLabel } from "../../registries/tool_catalog";
import { useContextUsage } from "../messages/useContextUsage";
import {
  useWorkflowStore,
  type AgentActivity,
} from "../../stores/workflow.store";
import { EXECUTION_STATUS } from "../../constants/execution-status.constants";
import type { ToolAction } from "../../types/chat/response.types";
import type { Message } from "../../types/chat/message.types";

export const useOrchestratorConversationSync = (
  agentId: string | null,
  conversationId: string | null | undefined,
  model?: any,
  account?: any,
) => {
  useEffect(() => {
    if (agentId !== ORCHESTRATOR_AGENT.id || !conversationId) return;
    const store = useWorkflowStore.getState();
    store.setOrchestratorConversationId(conversationId);
    store.adoptOrphanMessages(conversationId);
  }, [agentId, conversationId]);

  const modelKey = `${model?.providerId ?? ""}/${model?.id ?? ""}`;
  const accountKey = account?.id ?? "";
  useEffect(() => {
    if (agentId !== ORCHESTRATOR_AGENT.id) return;
    const store = useWorkflowStore.getState();
    if (model?.providerId && model?.id)
      store.setModel(ORCHESTRATOR_AGENT.id, model);
    if (account?.id) store.setAccount(ORCHESTRATOR_AGENT.id, account);
  }, [agentId, modelKey, accountKey]);
};

export const useAgentConversationSync = (
  agentId: string | null,
  conversationId: string | null | undefined,
) => {
  useEffect(() => {
    if (!agentId || agentId === ORCHESTRATOR_AGENT.id || !conversationId)
      return;
    useWorkflowStore
      .getState()
      .setAgentChatConversationId(agentId, conversationId);
  }, [agentId, conversationId]);
};

export const useAgentStatsSync = (
  agentId: string | null,
  messages: Message[],
) => {
  const usage = useContextUsage(messages);
  const count = messages.filter((m) => !m.isCancelled && !m.uiHidden).length;
  useEffect(() => {
    if (!agentId) return;
    useWorkflowStore
      .getState()
      .setAgentStats(agentId, { tokens: usage.total, messages: count });
  }, [agentId, usage.total, count]);
};

const summarizeAction = (action: ToolAction | undefined): string => {
  const p = action?.params ?? {};
  const target =
    p.file_path ??
    p.folder_path ??
    p.command ??
    p.agent_id ??
    p.file_name ??
    p.search_term ??
    "";
  return String(target).slice(0, 80);
};

interface UseAgentActivitySyncOptions {
  agentId: string | null;
  isProcessing: boolean;
  isStreaming: boolean;
  executionStatus: string;
  parsedMessages: any[];
  toolOutputs: Record<string, unknown>;
}

// ASSUMED: tool đang chờ = action của tin nhắn cuối chưa có toolOutputs
export const useAgentActivitySync = ({
  agentId,
  isProcessing,
  isStreaming,
  executionStatus,
  parsedMessages,
  toolOutputs,
}: UseAgentActivitySyncOptions) => {
  useEffect(() => {
    if (!agentId) return;
    const last = parsedMessages[parsedMessages.length - 1];
    // A running command already has a partial toolOutputs entry, so it stays pending until `done`.
    const pending =
      last?.role === "assistant"
        ? last.parsed?.actions?.find((a: any, i: number) => {
            const out = toolOutputs[`${last.id}-action-${a._index ?? i}`] as
              | { done?: boolean }
              | undefined;
            return (
              !out ||
              (getToolDef(a.type)?.blocksWhileRunning &&
                executionStatus === EXECUTION_STATUS.RUNNING &&
                !out.done)
            );
          })
        : undefined;
    let next: AgentActivity;
    if (isStreaming) {
      next = { state: "generating", label: "Generating response…" };
    } else if (pending && executionStatus === EXECUTION_STATUS.RUNNING) {
      next = {
        state: "tool",
        label: [
          `Running ${getToolLabel(pending.type)}`,
          summarizeAction(pending),
        ]
          .filter(Boolean)
          .join(" · "),
      };
    } else if (isProcessing) {
      next = { state: "waiting", label: "Waiting for response…" };
    } else if (pending) {
      next = {
        state: "approval",
        label: `Awaiting approval: ${getToolLabel(pending.type)}`,
      };
    } else {
      next = { state: "idle", label: "Idle" };
    }
    useWorkflowStore.getState().setAgentActivity(agentId, next);
  }, [
    agentId,
    isProcessing,
    isStreaming,
    executionStatus,
    parsedMessages,
    toolOutputs,
  ]);

  useEffect(
    () => () => {
      if (agentId) useWorkflowStore.getState().clearAgentActivity(agentId);
    },
    [agentId],
  );
};

export const useAgentTabPresence = (agentId: string | null) => {
  useEffect(() => {
    if (!agentId) return;
    useWorkflowStore.getState().markAgentOpen(agentId);
    return () => useWorkflowStore.getState().markAgentClosed(agentId);
  }, [agentId]);
};
