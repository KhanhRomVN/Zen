import { isOrchestratorAgent } from "@/features/chat/agents/agent.registry";
import { ORCHESTRATOR_AGENT } from "@/features/chat/agents/agent.registry";
import { useEffect, useState } from "react";
import { extensionService } from "@/shared/platform/extension.service";
import type { ConversationItem } from "@/features/history/history.exports";

export const useHomeConversations = () => {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);

  useEffect(() => {
    extensionService.postMessage({
      command: "getHistory",
      requestId: `home-enforce-${Date.now()}`,
    });
  }, []);

  useEffect(() => {
    const disposers = [
      extensionService.onEvent("historyResult", (msg) => {
        if (msg.history) {
          setConversations(
            msg.history.filter(
              (c: ConversationItem) =>
                !c.workflowAgentId ||
                isOrchestratorAgent(c.workflowAgentId),
            ),
          );
        }
        setIsLoadingConversations(false);
      }),
      extensionService.onEvent("deleteConversationResult", (msg) => {
        if (msg.success) {
          setConversations((prev) =>
            prev.filter((c) => c.id !== msg.conversationId),
          );
        }
      }),
    ];
    extensionService.postMessage({
      command: "getHistory",
      requestId: `home-hist-${Date.now()}`,
    });
    return () => disposers.forEach((dispose) => dispose());
  }, []);

  return { conversations, isLoadingConversations };
};
