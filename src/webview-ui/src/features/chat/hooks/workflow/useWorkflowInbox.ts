/**
 * ------------------------------------------------------------------
 * useWorkflowInbox
 * ------------------------------------------------------------------
 * Tập hợp hook và helper kết nối một tab agent với workflow store:
 * nhận tin trong inbox, đồng bộ conversation, thống kê, hoạt động và
 * trạng thái mở tab của agent.
 *
 * Main functions:
 * - wrapAgentMessage() / parseAgentMessage() : Đóng gói/giải mã tin giữa agent
 * - useWorkflowInbox()                : Tự gửi tin trong inbox khi agent rảnh
 * - useOrchestratorConversationSync() : Đồng bộ conversation và model của orchestrator
 * - useAgentConversationSync()        : Đồng bộ chat conversation của sub-agent
 * - useAgentStatsSync()               : Đồng bộ token và số message
 * - useAgentActivitySync()            : Đồng bộ trạng thái hoạt động
 * - useAgentTabPresence()             : Đánh dấu tab agent đang mở
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useRef } from 'react';

// ── Hooks ──
import { useContextUsage } from '../messages/useContextUsage';

// ── Stores ──
import { useWorkflowStore, type AgentActivity } from '../../stores/workflow.store';

// ── Utils ──
import { EXECUTION_STATUS } from '../../constants/execution-status.constants';

// ── Types ──
import type { ToolAction } from '../../types/chat/response.types';
import { getToolLabel } from '../../tools/tool-tag.registry';
import { TOOL_REGISTRY } from '@/features/chat/tools/tool.registry';

// ── Types ──
import type { Message } from '../../types/chat/message.types';

// ─── Constants ──────────────────────────────────────────────────────────
const AGENT_MESSAGE_REGEX = /<agent-message from="([^"]+)">\n([\s\S]*?)\n<\/agent-message>/;

export const wrapAgentMessage = (from: string, content: string): string =>
  `<agent-message from="${from}">\n${content}\n</agent-message>`;

export const parseAgentMessage = (content: string): { from: string; body: string } | null => {
  const match = content.match(AGENT_MESSAGE_REGEX);
  return match ? { from: match[1], body: match[2] } : null;
};

const SEND_GUARD_MS = 3000;

interface UseWorkflowInboxOptions {
  agentId: string | null;
  isProcessing: boolean;
  sendMessage: (content: string, files?: any[], model?: any, account?: any) => any;
  fallbackModel: any;
  fallbackAccount: any;
  blocked?: boolean;
}

export const useWorkflowInbox = ({
  agentId,
  isProcessing,
  sendMessage,
  fallbackModel,
  fallbackAccount,
  blocked = false,
}: UseWorkflowInboxOptions) => {
  const item = useWorkflowStore((s) => (agentId ? s.inbox[agentId]?.[0] : undefined));
  const sendingRef = useRef(false);

  useEffect(() => {
    if (isProcessing) sendingRef.current = false;
  }, [isProcessing]);

  useEffect(() => {
    if (!agentId || !item || isProcessing || blocked || sendingRef.current) return;
    const store = useWorkflowStore.getState();
    const config = store.configs[agentId];
    const model = config?.model ?? fallbackModel;
    const account = config?.account ?? fallbackAccount;
    if (agentId !== 'orchestrator' && (!model || !account)) return;
    sendingRef.current = true;
    store.shiftInbox(agentId);

    sendMessage(wrapAgentMessage(item.from, item.content), [], model, account);
    const timer = setTimeout(() => {
      sendingRef.current = false;
    }, SEND_GUARD_MS);
    return () => clearTimeout(timer);
  }, [agentId, item, isProcessing, blocked, sendMessage, fallbackModel, fallbackAccount]);
};

export const useOrchestratorConversationSync = (
  agentId: string | null,
  conversationId: string | null | undefined,
  model?: any,
  account?: any,
) => {
  useEffect(() => {
    if (agentId !== 'orchestrator' || !conversationId) return;
    const store = useWorkflowStore.getState();
    store.setOrchestratorConversationId(conversationId);
    store.adoptOrphanMessages(conversationId);
  }, [agentId, conversationId]);

  const modelKey = `${model?.providerId ?? ''}/${model?.id ?? ''}`;
  const accountKey = account?.id ?? '';
  useEffect(() => {
    if (agentId !== 'orchestrator') return;
    const store = useWorkflowStore.getState();
    if (model?.providerId && model?.id) store.setModel('orchestrator', model);
    if (account?.id) store.setAccount('orchestrator', account);
  }, [agentId, modelKey, accountKey]);
};

export const useAgentConversationSync = (
  agentId: string | null,
  conversationId: string | null | undefined,
) => {
  useEffect(() => {
    if (!agentId || agentId === 'orchestrator' || !conversationId) return;
    useWorkflowStore.getState().setAgentChatConversationId(agentId, conversationId);
  }, [agentId, conversationId]);
};

export const useAgentStatsSync = (agentId: string | null, messages: Message[]) => {
  const usage = useContextUsage(messages);
  const count = messages.filter((m) => !m.isCancelled && !m.uiHidden).length;
  useEffect(() => {
    if (!agentId) return;
    useWorkflowStore.getState().setAgentStats(agentId, { tokens: usage.total, messages: count });
  }, [agentId, usage.total, count]);
};

const summarizeAction = (action: ToolAction | undefined): string => {
  const p = action?.params ?? {};
  const target =
    p.file_path ?? p.folder_path ?? p.command ?? p.agent_id ?? p.file_name ?? p.search_term ?? '';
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
      last?.role === 'assistant'
        ? last.parsed?.actions?.find((a: any, i: number) => {
            const out = toolOutputs[`${last.id}-action-${a._index ?? i}`] as
              { done?: boolean } | undefined;
            return (
              !out ||
              (a.type === TOOL_REGISTRY.runCommand.id &&
                executionStatus === EXECUTION_STATUS.RUNNING &&
                !out.done)
            );
          })
        : undefined;
    let next: AgentActivity;
    if (isStreaming) {
      next = { state: 'generating', label: 'Generating response…' };
    } else if (pending && executionStatus === EXECUTION_STATUS.RUNNING) {
      next = {
        state: 'tool',
        label: [`Running ${getToolLabel(pending.type)}`, summarizeAction(pending)]
          .filter(Boolean)
          .join(' · '),
      };
    } else if (isProcessing) {
      next = { state: 'waiting', label: 'Waiting for response…' };
    } else if (pending) {
      next = { state: 'approval', label: `Awaiting approval: ${getToolLabel(pending.type)}` };
    } else {
      next = { state: 'idle', label: 'Idle' };
    }
    useWorkflowStore.getState().setAgentActivity(agentId, next);
  }, [agentId, isProcessing, isStreaming, executionStatus, parsedMessages, toolOutputs]);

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
