/**
 * ------------------------------------------------------------------
 * Agent Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu dùng chung cho các agent trong workflow đa agent:
 * định danh, loại agent và message giữa các agent. Hằng số theo agent
 * nằm ở constants/agents.constants.ts.
 *
 * Main types:
 * - AgentId, ParticipantId, AgentType : Định danh và loại agent
 * - USER_ID             : ID cố định của người dùng
 * - WorkflowAgent       : Thông tin một agent trong workflow
 * - ParticipantSnapshot : Ảnh chụp thông tin người tham gia
 * - WorkflowMessage     : Message trao đổi giữa các agent
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export type AgentId = string;

export const USER_ID = 'user';
export type ParticipantId = AgentId | typeof USER_ID;

export type AgentType = 'orchestrator' | 'planner' | 'executor' | 'reviewer' | 'runner';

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


