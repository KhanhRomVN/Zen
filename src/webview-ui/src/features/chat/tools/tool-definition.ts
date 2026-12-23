/**
 * ------------------------------------------------------------------
 * Tool Definition
 * ------------------------------------------------------------------
 * Contract dùng chung cho mọi tool: ToolDefinition, kiểu doc và timeout.
 * Mỗi tool khai báo definition của mình trong <tool>/<tool>.definition.ts;
 * tool.registry.ts chỉ aggregate.
 * ------------------------------------------------------------------
 */

import type React from 'react';
import type { ToolExecutor } from '../types/tool/executor.types';
import type { TagDefinition } from '../types/tool/tag.types';
import type { ToolLogic } from './tool-logic.types';
import type { McpToolDefinition } from '../types/agent/zen_module.types';
import type { SensitiveOperation } from '../stores/sensitive_file.store';

export const TOOL_TIMEOUT = {
  default: 60000,
  agent: 20000,
  create: 15000,
  poll: 5000,
} as const;

// ===== TOOL DOC TYPES =====

export type ToolParams = Record<string, string | number>;

export type ToolRole =
  | 'code'
  | 'executor'
  | 'planner'
  | 'reviewer'
  | 'runner'
  | 'orchestrator';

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

export interface ToolDefinition {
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
  fileOperation?: SensitiveOperation;
  keepExpanded?: boolean;
  hideUntilApproved?: boolean;
  revertEffect?: 'undo' | 'restore' | 'remove';
  loadLogic?: () => Promise<{ default: ToolLogic }>;
  mcp?: Omit<McpToolDefinition, 'name'>;
}
