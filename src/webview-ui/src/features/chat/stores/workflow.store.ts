import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import type {
  ParticipantSnapshot,
  WorkflowAgent,
  WorkflowMessage,
} from "../types/agent/agents.types";
import { USER_ID } from "../types/agent/agents.types";
import { PRIMARY_AGENT, isPrimaryAgent } from "../constants/agents.constants";
import type { SystemPromptMode } from "../prompts/shared/mode-behaviors";

export interface WorkflowAgentConfig {
  model: any | null;
  account: any | null;
}

export const EMPTY_AGENT_CONFIG: WorkflowAgentConfig = {
  model: null,
  account: null,
};

export interface AgentStats {
  tokens: number;
  messages: number;
}

export interface AgentActivity {
  state: "idle" | "waiting" | "generating" | "tool" | "approval";
  label: string;
}

export interface WorkflowInboxItem {
  from: string;
  content: string;
}

interface WorkflowState {
  configs: Record<string, WorkflowAgentConfig>;
  agents: WorkflowAgent[];
  messages: WorkflowMessage[];
  // ASSUMED: VS Code webview không có code.store; conversation id của orchestrator và danh sách tab đang mở do UI báo vào store
  orchestratorConversationId: string | null;
  openAgentIds: string[];
  // ASSUMED: not persisted; after a reload sub-agents fall back to the global style code until the orchestrator sends again
  orchestratorStyleCode: SystemPromptMode | null;
  inbox: Record<string, WorkflowInboxItem[]>;
  // ASSUMED: không persist; mỗi tab agent tự báo tổng token/tin nhắn khi đang mở
  stats: Record<string, AgentStats>;
  // ASSUMED: persist; tổng token/msg của sub-agent theo từng conversation orchestrator, giữ lại sau delete_agent; agent chưa mở tab từ khi có cơ chế này thì chưa được tính
  agentUsage: Record<string, Record<string, AgentStats>>;
  // ASSUMED: không persist; mỗi tab agent tự báo hoạt động trực tiếp khi đang mở
  activity: Record<string, AgentActivity>;

  setAgentStats: (agentId: string, stats: AgentStats) => void;
  setAgentActivity: (agentId: string, activity: AgentActivity) => void;
  clearAgentActivity: (agentId: string) => void;
  setModel: (agentId: string, model: any) => void;
  setAccount: (agentId: string, account: any) => void;
  addAgent: (agent: WorkflowAgent) => void;
  removeAgent: (agentId: string) => void;
  setAgentChatConversationId: (agentId: string, conversationId: string) => void;
  getAgent: (agentId: string) => WorkflowAgent | undefined;
  addMessage: (message: Omit<WorkflowMessage, "id" | "timestamp">) => void;
  clearMessages: () => void;
  adoptOrphanMessages: (conversationId: string) => void;
  setOrchestratorConversationId: (conversationId: string | null) => void;
  setOrchestratorStyleCode: (mode: SystemPromptMode) => void;
  markAgentOpen: (agentId: string) => void;
  markAgentClosed: (agentId: string) => void;
  enqueueInbox: (agentId: string, item: WorkflowInboxItem) => void;
  shiftInbox: (agentId: string) => void;
  deliver: (from: string, to: string, content: string) => void;
}

const snapshotParticipant = (
  s: { agents: WorkflowAgent[]; configs: Record<string, WorkflowAgentConfig> },
  id: string,
): ParticipantSnapshot => {
  if (id === USER_ID) return { name: "You" };
  const agent = s.agents.find((a) => a.id === id);
  const model = s.configs[id]?.model;
  return {
    name: agent?.name ?? id,
    type: agent?.type,
    color: agent?.color,
    providerId: model?.providerId ?? model?.provider_id,
    modelId: model?.modelId ?? model?.id,
  };
};

let lastSaved: WorkflowState | undefined;

let saveFailed = false;

const changedOnlyStorage: PersistStorage<WorkflowState> = {
  getItem: (name) => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(name);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.error("[WorkflowStore] Cannot read persisted state, using defaults", error);
      // Keep the broken record: the next save overwrites the original key
      if (raw) {
        try {
          localStorage.setItem(`${name}.corrupt`, raw);
        } catch (backupError) {
          console.error("[WorkflowStore] Cannot back up corrupt state", backupError);
        }
      }
      return null;
    }
  },
  setItem: (name, value) => {
    const { configs, agents, messages, agentUsage, inbox } = value.state;
    if (
      lastSaved &&
      lastSaved.configs === configs &&
      lastSaved.agents === agents &&
      lastSaved.messages === messages &&
      lastSaved.agentUsage === agentUsage &&
      lastSaved.inbox === inbox
    )
      return;
    try {
      localStorage.setItem(name, JSON.stringify(value));
      lastSaved = value.state;
      saveFailed = false;
    } catch (error) {
      if (!saveFailed) console.error("[WorkflowStore] Cannot persist state", error);
      saveFailed = true;
    }
  },
  removeItem: (name) => {
    lastSaved = undefined;
    localStorage.removeItem(name);
  },
};

export const useWorkflowStore = create<WorkflowState>()(
  persist(
    (set, get) => ({
      configs: {},
      agents: [PRIMARY_AGENT],
      messages: [],
      orchestratorConversationId: null,
      orchestratorStyleCode: null,
      openAgentIds: [],
      inbox: {},
      stats: {},
      agentUsage: {},
      activity: {},

      setAgentActivity: (agentId, activity) =>
        set((s) => {
          const prev = s.activity[agentId];
          return prev &&
            prev.state === activity.state &&
            prev.label === activity.label
            ? s
            : { activity: { ...s.activity, [agentId]: activity } };
        }),

      clearAgentActivity: (agentId) =>
        set((s) => {
          if (!(agentId in s.activity)) return s;
          const { [agentId]: _removed, ...activity } = s.activity;
          return { activity };
        }),

      setAgentStats: (agentId, stats) =>
        set((s) => {
          const prev = s.stats[agentId];
          if (prev && prev.tokens === stats.tokens && prev.messages === stats.messages) return s;
          const convId =
            isPrimaryAgent(agentId)
              ? null
              : (s.agents.find((a) => a.id === agentId)?.conversationId ??
                s.orchestratorConversationId);
          return {
            stats: { ...s.stats, [agentId]: stats },
            ...(convId
              ? {
                  agentUsage: {
                    ...s.agentUsage,
                    [convId]: { ...s.agentUsage[convId], [agentId]: stats },
                  },
                }
              : {}),
          };
        }),

      setModel: (agentId, model) =>
        set((s) => ({
          configs: {
            ...s.configs,
            [agentId]: { ...(s.configs[agentId] ?? EMPTY_AGENT_CONFIG), model },
          },
        })),

      setAccount: (agentId, account) =>
        set((s) => ({
          configs: {
            ...s.configs,
            [agentId]: { ...(s.configs[agentId] ?? EMPTY_AGENT_CONFIG), account },
          },
        })),

      addAgent: (agent) =>
        set((s) => {
          if (s.agents.some((a) => a.id === agent.id)) return s;
          const conversationId =
            agent.conversationId ?? s.orchestratorConversationId;
          return { agents: [...s.agents, { ...agent, conversationId }] };
        }),

      removeAgent: (agentId) =>
        set((s) => {
          const { [agentId]: _removedInbox, ...inbox } = s.inbox;
          return {
            agents: s.agents.filter((a) => a.id !== agentId),
            openAgentIds: s.openAgentIds.filter((id) => id !== agentId),
            inbox,
          };
        }),

      setAgentChatConversationId: (agentId, conversationId) =>
        set((s) =>
          s.agents.some(
            (a) => a.id === agentId && a.chatConversationId !== conversationId,
          )
            ? {
                agents: s.agents.map((a) =>
                  a.id === agentId
                    ? { ...a, chatConversationId: conversationId }
                    : a,
                ),
              }
            : s,
        ),

      getAgent: (agentId) => get().agents.find((a) => a.id === agentId),

      addMessage: (message) =>
        set((s) => ({
          messages: [
            ...s.messages,
            {
              ...message,
              conversationId:
                message.conversationId ?? s.orchestratorConversationId,
              fromInfo: message.fromInfo ?? snapshotParticipant(s, message.from),
              toInfo: message.toInfo ?? snapshotParticipant(s, message.to),
              id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
              timestamp: Date.now(),
            },
          ],
        })),

      clearMessages: () => set({ messages: [] }),

      adoptOrphanMessages: (conversationId) =>
        set((s) =>
          s.messages.some((m) => !m.conversationId) ||
          s.agents.some((a) => !a.conversationId && !isPrimaryAgent(a.id))
            ? {
                messages: s.messages.map((m) =>
                  m.conversationId ? m : { ...m, conversationId },
                ),
                agents: s.agents.map((a) =>
                  a.conversationId || isPrimaryAgent(a.id)
                    ? a
                    : { ...a, conversationId },
                ),
              }
            : s,
        ),

      setOrchestratorConversationId: (conversationId) =>
        set({ orchestratorConversationId: conversationId }),

      setOrchestratorStyleCode: (mode) => set({ orchestratorStyleCode: mode }),

      markAgentOpen: (agentId) =>
        set((s) =>
          s.openAgentIds.includes(agentId)
            ? s
            : { openAgentIds: [...s.openAgentIds, agentId] },
        ),

      markAgentClosed: (agentId) =>
        set((s) => ({
          openAgentIds: s.openAgentIds.filter((id) => id !== agentId),
        })),

      enqueueInbox: (agentId, item) =>
        set((s) => ({
          inbox: { ...s.inbox, [agentId]: [...(s.inbox[agentId] ?? []), item] },
        })),

      shiftInbox: (agentId) =>
        set((s) => ({
          inbox: { ...s.inbox, [agentId]: (s.inbox[agentId] ?? []).slice(1) },
        })),

      deliver: (from, to, content) => {
        const now = new Date();
        const time = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
        get().addMessage({ from, to, content, time });
        get().enqueueInbox(to, { from, content });
      },
    }),
    {
      name: "zen-agent-workflow",
      storage: changedOnlyStorage,
      partialize: (s) =>
        ({
          configs: s.configs,
          agents: s.agents,
          messages: s.messages,
          agentUsage: s.agentUsage,
          inbox: s.inbox,
        }) as unknown as WorkflowState,
      merge: (persisted, current) => {
        const saved = (persisted as Partial<WorkflowState> | undefined) ?? {};
        const savedAgents = saved.agents ?? [];
        const agents = savedAgents.some((a) => isPrimaryAgent(a.id))
          ? savedAgents
          : [PRIMARY_AGENT, ...savedAgents];
        return {
          ...current,
          configs: saved.configs ?? current.configs,
          agents,
          messages: saved.messages ?? current.messages,
          agentUsage: saved.agentUsage ?? current.agentUsage,
          inbox: saved.inbox ?? current.inbox,
        };
      },
    },
  ),
);

export const getOrchestratorConversationId = (): string | null =>
  useWorkflowStore.getState().orchestratorConversationId;

export const isAgentInCurrentWorkflow = (agent: WorkflowAgent): boolean => {
  if (isPrimaryAgent(agent.id)) return true;
  const convId = getOrchestratorConversationId();
  return !agent.conversationId || !convId || agent.conversationId === convId;
};