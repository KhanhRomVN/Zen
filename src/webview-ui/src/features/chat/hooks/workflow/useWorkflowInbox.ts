/**
 * ------------------------------------------------------------------
 * useWorkflowInbox
 * ------------------------------------------------------------------
 * Tự gửi tin trong inbox của workflow store khi agent rảnh.
 *
 * Main functions:
 * - useWorkflowInbox() : Tự gửi tin trong inbox khi agent rảnh
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { ORCHESTRATOR_AGENT } from "../../agents/agent.registry";
import { useEffect, useRef } from "react";

// ── Stores ──
import {
  useWorkflowStore,
} from "../../stores/workflow.store";

// ── Utils ──
import { wrapAgentMessage } from "../../utils/agent_message.util";


// ─── Constants ──────────────────────────────────────────────────────────

const SEND_GUARD_MS = 3000;

interface UseWorkflowInboxOptions {
  agentId: string | null;
  isProcessing: boolean;
  sendMessage: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
  ) => any;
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
  const item = useWorkflowStore((s) =>
    agentId ? s.inbox[agentId]?.[0] : undefined,
  );
  const sendingRef = useRef(false);

  useEffect(() => {
    if (isProcessing) sendingRef.current = false;
  }, [isProcessing]);

  useEffect(() => {
    if (!agentId || !item || isProcessing || blocked || sendingRef.current)
      return;
    const store = useWorkflowStore.getState();
    const config = store.configs[agentId];
    const model = config?.model ?? fallbackModel;
    const account = config?.account ?? fallbackAccount;
    if (agentId !== ORCHESTRATOR_AGENT.id && (!model || !account)) return;
    sendingRef.current = true;
    store.shiftInbox(agentId);

    sendMessage(wrapAgentMessage(item.from, item.content), [], model, account);
    const timer = setTimeout(() => {
      sendingRef.current = false;
    }, SEND_GUARD_MS);
    return () => clearTimeout(timer);
  }, [
    agentId,
    item,
    isProcessing,
    blocked,
    sendMessage,
    fallbackModel,
    fallbackAccount,
  ]);
};
