/**
 * ------------------------------------------------------------------
 * Tool Definition
 * ------------------------------------------------------------------
 * Contract dùng chung cho mọi tool: ToolDefinition, kiểu doc và timeout.
 * Mỗi tool khai báo definition của mình trong <tool>/<tool>.definition.ts;
 * tool.registry.ts chỉ aggregate.
 * ------------------------------------------------------------------
 */
import type { AgentType } from "../agent/agents.types";

import type React from 'react';
import type { LucideIcon } from 'lucide-react';
import type { ContentBlock } from '../chat/response.types';
import type { ToolExecutor } from './executor.types';
import type { TagDefinition } from './tag.types';
import type { McpToolDefinition } from './mcp.types';


export interface ToolFileChange {
  additions: number;
  deletions: number;
  deleted: boolean;
}

export type XmlFileChangeMap = Map<
  string,
  { additions: number; deletions: number }
>;

export interface ToolLogic {
  formatAction?: (action: { params: Record<string, any> }) => string;
  getFileChange?: (params: Record<string, any>) => ToolFileChange | null;

  scanXmlFileChanges?: (content: string, changes: XmlFileChangeMap) => void;
}

export const TOOL_TIMEOUT = {
  default: 60000,
  agent: 20000,
  create: 15000,
  poll: 5000,
} as const;

// ===== TOOL DOC TYPES =====

export type ToolParams = Record<string, string | number>;

export type ToolRole = 'code' | AgentType;

export interface ToolExample {
  params: ToolParams;
  note: string;
}

export interface ToolDoc {
  description: string;
  examples: ToolExample[];
  roleDescriptions?: Partial<Record<ToolRole, string>>;
  roleExamples?: Partial<Record<ToolRole, ToolExample[]>>;
}

export interface ExecutorDeps {
  pendingToolResolvers?: Map<string, (result: string | null) => void>;
  commandStartTimes?: Map<string, number>;
  earlyCommandResults?: Map<string, any>;
}

export interface ToolDefinition extends ToolLogic {
  id: string;
  title?: string | null;

  timeout?: number;
  hidden?: boolean;
  features?: TagDefinition['features'];
  doc?: ToolDoc;
  isFile?: boolean;
  isReadOnlyAgent?: boolean;
  parse?: (inner: string) => Record<string, any>;
  loadExecutor?: (deps: ExecutorDeps) => Promise<ToolExecutor | null>;
  loadRenderer?: () => Promise<React.ComponentType<any>>;
  isFileMutation?: boolean;

  keepExpanded?: boolean;
  isContent?: boolean;
  /** Output được đẩy dần lúc chạy, không ghi đè bằng kết quả cuối. */
  streamsOutput?: boolean;
  keepsStructuredOutput?: boolean;
  /** Param dùng làm tên hiển thị thay cho tên file. */
  summaryParam?: string;
  /** Tag XML chứa thẳng giá trị của param này, không bọc thẻ con. */
  xmlValueParam?: string;
  icon?: { Icon: LucideIcon; color: string };
  endsResponse?: boolean;
  requiresUserAction?: boolean;
  blocksWhileRunning?: boolean;
  /** null: tag chưa có nội dung hợp lệ. */
  fromXml?: (inner: string, rawXml: string) => ContentBlock | null;
  /** undefined: JSON sai schema (fallback markdown); null: hợp lệ nhưng rỗng. */
  fromJson?: (data: Record<string, any>) => ContentBlock | null | undefined;
  sectionRole?: 'prose' | 'silent' | 'interaction';
  hideUntilApproved?: boolean;
  revertEffect?: 'undo' | 'restore' | 'remove';
  mcp?: Omit<McpToolDefinition, 'name'>;
}
