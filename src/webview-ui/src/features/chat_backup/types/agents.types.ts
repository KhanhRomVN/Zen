export type AgentId = string;

export const USER_ID = "user";
export type ParticipantId = AgentId | typeof USER_ID;

export type AgentType =
  | "orchestrator"
  | "planner"
  | "executor"
  | "reviewer"
  | "tester";

export interface WorkflowAgent {
  id: AgentId;
  name: string;
  title: string;
  type: AgentType;
  color: string;
  conversationId?: string | null;
  chatConversationId?: string | null;
}

export interface ParticipantSnapshot {
  name: string;
  type?: AgentType;
  color?: string;
  providerId?: string;
  modelId?: string;
}

export interface WorkflowMessage {
  id: string;
  from: ParticipantId;
  to: ParticipantId;
  content: string;
  time: string;
  timestamp: number;
  conversationId?: string | null;
  fromInfo?: ParticipantSnapshot;
  toInfo?: ParticipantSnapshot;
}

export const ORCHESTRATOR_AGENT: WorkflowAgent = {
  id: "orchestrator",
  name: "Orchestrator",
  title: "Team coordinator",
  type: "orchestrator",
  color: "#A78BFA",
};

export const AGENT_TYPE_COLORS: Record<AgentType, string> = {
  orchestrator: "#A78BFA",
  planner: "#34D399",
  executor: "#60A5FA",
  reviewer: "#F59E0B",
  tester: "#F472B6",
};