import { ORCHESTRATOR_AGENT } from "@/features/chat/agents/agent.registry";
import type { ToolFormat } from "@/shared/types/tool-format";
import {
  OPEN_AGENT_PANEL_EVENT,
  FOCUS_AGENT_PANEL_EVENT,
  CLOSE_AGENT_PANEL_EVENT,
} from "@/features/chat/constants/agents.constants";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useWorkflowStore } from "@/features/chat/stores/workflow.store";
import { AgentScopeContext } from "@/features/chat/contexts/agent-scope.context";
import { isOrchestratorAgent } from "@/features/chat/agents/agent.registry";
import ChatPanel from "@/features/chat";
import HomePanel from "@/features/home";
import HistoryPanel from "@/features/history";
import SettingsPanel from "@/features/setting";
import AccountPanel from "@/features/account";
import MarketplacePanel from "@/features/marketplace";
import { extensionService } from "@/shared/platform/extension.service";
import { ChatSession } from "@/features/chat/types/chat/chat.types";
import { AppProviders } from "@/context/AppProviders";
import { usePanelNavigation } from "@/context/usePanelNavigation";

(window as any).storage = extensionService.getStorage();

type ConversationOverrides = {
  useSkillEnabled?: boolean;
  toolFormat?: ToolFormat;
  workflowAgentId?: string | null;
};

interface AgentPanelEntry {
  agentId: string;
  title: string;
  sessionId: number;
  conversationId?: string;
}

type InitialMessageData = {
  content: string;
  files: any[];
  model: any;
  account: any;
  conversationOverrides?: ConversationOverrides;
};

const App: React.FC = () => {
  useEffect(() => {
    try {
      const lastClear = sessionStorage.getItem("zen-last-clear");
      const now = Date.now();
      if (!lastClear || now - parseInt(lastClear) > 60000) {
        sessionStorage.clear();
        sessionStorage.setItem("zen-last-clear", now.toString());
      }
    } catch (error) {}
  }, []);

  const [currentChat, setCurrentChat] = useState<ChatSession | null>(null);
  const [homeInitialValue, setHomeInitialValue] = useState("");
  const [initialMessageData, setInitialMessageData] =
    useState<InitialMessageData | null>(null);

  const [mainAgentId, setMainAgentId] = useState<string | null>(null);
  const [agentPanels, setAgentPanels] = useState<AgentPanelEntry[]>([]);
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null);

  const resetWorkflow = useCallback(() => {
    setMainAgentId(null);
    setAgentPanels([]);
    setActiveAgentId(null);
  }, []);

  const handleNewChat = useCallback(() => {
    setCurrentChat(null);
    setInitialMessageData(null);
    resetWorkflow();
  }, [resetWorkflow]);

  const currentChatRef = useRef(currentChat);
  currentChatRef.current = currentChat;
  const mainAgentIdRef = useRef(mainAgentId);
  mainAgentIdRef.current = mainAgentId;

  useEffect(() => {
    const onOpen = (e: Event) => {
      const { agentId, title, done } = (e as CustomEvent).detail ?? {};
      if (
        !agentId ||
        mainAgentIdRef.current !== ORCHESTRATOR_AGENT.id ||
        !currentChatRef.current
      ) {
        done?.(false);
        return;
      }
      setAgentPanels((prev) =>
        prev.some((p) => p.agentId === agentId)
          ? prev
          : [
              ...prev,
              { agentId, title: title ?? agentId, sessionId: Date.now() },
            ],
      );
      done?.(true);
    };
    const onClose = (e: Event) => {
      const { agentId } = (e as CustomEvent).detail ?? {};
      setAgentPanels((prev) => prev.filter((p) => p.agentId !== agentId));
      setActiveAgentId((cur) => (cur === agentId ? null : cur));
    };
    const onFocus = (e: Event) => {
      const { agentId, title } = (e as CustomEvent).detail ?? {};
      if (!agentId) return;
      if (agentId === ORCHESTRATOR_AGENT.id) {
        setActiveAgentId(null);
        return;
      }
      if (mainAgentIdRef.current !== ORCHESTRATOR_AGENT.id) return;
      setAgentPanels((prev) =>
        prev.some((p) => p.agentId === agentId)
          ? prev
          : [
              ...prev,
              { agentId, title: title ?? agentId, sessionId: Date.now() },
            ],
      );
      setActiveAgentId(agentId);
    };
    window.addEventListener(OPEN_AGENT_PANEL_EVENT, onOpen);
    window.addEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
    window.addEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
    return () => {
      window.removeEventListener(OPEN_AGENT_PANEL_EVENT, onOpen);
      window.removeEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
      window.removeEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
    };
  }, []);

  const {
    showHistory,
    showSettings,
    showAccounts,
    showMarketplace,
    closeHistoryAndSettings,
    openAccounts,
    openHistory,
    closeHistory,
    closeSettings,
    closeAccounts,
    closeMarketplace,
  } = usePanelNavigation(handleNewChat);

  const handleLoadConversation = useCallback(
    (conversationId: string, sessionId: number, folderPath: string | null) => {
      setCurrentChat({
        sessionId,
        folderPath,
        conversationId,
        canAccept: true,
      });
      resetWorkflow();
      closeHistoryAndSettings();
      void (async () => {
        try {
          const meta = await new Promise<any>((resolve) => {
            const requestId = `wf-meta-${Date.now()}`;
            const timer = setTimeout(() => {
              extensionService.removeMessageListener(onMessage);
              console.warn("[DEBUG][App] getConversation timeout:", requestId);
              resolve(null);
            }, 3000);
            const onMessage = (event: MessageEvent) => {
              const data = event.data;
              if (
                data?.command !== "conversationResult" ||
                data.requestId !== requestId
              )
                return;
              clearTimeout(timer);
              extensionService.removeMessageListener(onMessage);
              resolve(data.data?.metadata ?? null);
            };
            extensionService.addMessageListener(onMessage);
            extensionService.postMessage({
              command: "getConversation",
              conversationId,
              requestId,
            });
          });
          const isMulti =
            isOrchestratorAgent(meta?.workflowAgentId) ||
            useWorkflowStore
              .getState()
              .agents.some(
                (a) =>
                  !isOrchestratorAgent(a.id) &&
                  a.conversationId === conversationId,
              );
          if (!isMulti) return;
          setMainAgentId(ORCHESTRATOR_AGENT.id);
          setAgentPanels(
            useWorkflowStore
              .getState()
              .agents.filter(
                (a) =>
                  !isOrchestratorAgent(a.id) &&
                  a.conversationId === conversationId,
              )
              .map((a, i) => ({
                agentId: a.id,
                title: a.title ?? a.name,
                sessionId: Date.now() + i,
                conversationId: a.chatConversationId ?? undefined,
              })),
          );
        } catch (err) {
          console.error("[DEBUG][App] load metadata failed:", err);
        }
      })();
    },
    [closeHistoryAndSettings, resetWorkflow],
  );

  const handleHomeSendMessage = useCallback(
    (
      content: string,
      files: any[],
      model: any,
      account: any,
      conversationOverrides?: ConversationOverrides,
    ) => {
      setInitialMessageData({
        content,
        files,
        model,
        account,
        conversationOverrides,
      });
      setCurrentChat({
        sessionId: Date.now(),
        folderPath: (window as any).__zenWorkspaceFolderPath || null,
        conversationId: "",
        canAccept: true,
      });
      setHomeInitialValue("");
      setMainAgentId(conversationOverrides?.workflowAgentId ?? null);
      setAgentPanels([]);
      setActiveAgentId(null);
    },
    [],
  );

  const handleBack = useCallback(
    (contentToReturn?: string) => {
      setCurrentChat(null);
      resetWorkflow();
      setHomeInitialValue(
        typeof contentToReturn === "string" && contentToReturn.trim()
          ? contentToReturn
          : "",
      );
    },
    [resetWorkflow],
  );

  const isMultiAgent = mainAgentId === ORCHESTRATOR_AGENT.id && !!currentChat;

  const handleClearInitialData = useCallback(() => {
    setInitialMessageData(null);
  }, []);

  return (
    <AppProviders>
      <div className="app-container">
        {currentChat && (
          <div
            style={{
              display: activeAgentId ? "none" : "flex",
              flexDirection: "column",
              flex: 1,
              minHeight: 0,
              height: "100%",
            }}
          >
            <ChatPanel
              currentChat={currentChat}
              onBack={handleBack}
              onLoadConversation={handleLoadConversation}
              initialMessageData={initialMessageData}
              onClearInitialData={handleClearInitialData}
              workflowAgentId={mainAgentId}
            />
          </div>
        )}
        {isMultiAgent &&
          agentPanels.map((p) => (
            <div
              key={p.agentId}
              style={{
                display: activeAgentId === p.agentId ? "flex" : "none",
                flexDirection: "column",
                flex: 1,
                minHeight: 0,
                height: "100%",
              }}
            >
              <AgentScopeContext.Provider
                value={{
                  agentId: p.agentId,
                  isActive: activeAgentId === p.agentId,
                }}
              >
                <ChatPanel
                  currentChat={{
                    sessionId: p.sessionId,
                    folderPath: currentChat!.folderPath,
                    conversationId: p.conversationId ?? "",
                    canAccept: true,
                  }}
                  onBack={handleBack}
                  workflowAgentId={p.agentId}
                />
              </AgentScopeContext.Provider>
            </div>
          ))}
        {!currentChat && (
          <HomePanel
            onSendMessage={handleHomeSendMessage}
            onLoadConversation={handleLoadConversation}
            initialValue={homeInitialValue}
            onOpenAccounts={openAccounts}
            onOpenHistory={openHistory}
          />
        )}
        <HistoryPanel
          isOpen={showHistory}
          onClose={closeHistory}
          onLoadConversation={handleLoadConversation}
        />
        <SettingsPanel isOpen={showSettings} onClose={closeSettings} />
        <AccountPanel isOpen={showAccounts} onClose={closeAccounts} />
        <MarketplacePanel isOpen={showMarketplace} onClose={closeMarketplace} />
      </div>
    </AppProviders>
  );
};

export default App;
