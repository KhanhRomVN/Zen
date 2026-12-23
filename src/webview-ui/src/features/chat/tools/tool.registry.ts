import type { ToolId } from './tool-ids';
import type { ToolDefinition } from './tool-definition';
import type { McpToolDefinition } from '../types/agent/zen_module.types';
import { readFileTool } from './read-file/read-file.definition';
import { writeToFileTool } from './write-to-file/write-to-file.definition';
import { replaceInFileTool } from './replace-in-file/replace-in-file.definition';
import { listFilesTool } from './list-files/list-files.definition';
import { findFilesTool } from './find-files/find-files.definition';
import { grepTool } from './grep/grep.definition';
import { deleteFileTool } from './delete-file/delete-file.definition';
import { runCommandTool } from './run-command/run-command.definition';
import { readSkillTool } from './read-skill/read-skill.definition';
import { listAgentsTool } from './list-agents/list-agents.definition';
import { createAgentTool } from './create-agent/create-agent.definition';
import { sendMessageTool } from './send-message/send-message.definition';
import { receiveMessageTool } from './receive-message/receive-message.definition';
import { deleteAgentTool } from './delete-agent/delete-agent.definition';
import { conversationTitleTool } from './conversation-title/conversation-title.definition';

export * from './tool-definition';

// Parser phải đồng bộ (dùng lúc stream/parse) nên được import tĩnh trong definition;
// Executor, Renderer, Logic được import động (code-split) qua loadExecutor/loadRenderer/loadLogic.
export const TOOL_REGISTRY = {
  readFile: readFileTool,
  writeToFile: writeToFileTool,
  replaceInFile: replaceInFileTool,
  listFiles: listFilesTool,
  findFiles: findFilesTool,
  grep: grepTool,
  deleteFile: deleteFileTool,
  runCommand: runCommandTool,
  readSkill: readSkillTool,
  listAgents: listAgentsTool,
  createAgent: createAgentTool,
  sendMessage: sendMessageTool,
  receiveMessage: receiveMessageTool,
  deleteAgent: deleteAgentTool,
  conversationTitle: conversationTitleTool,
};

// ===== TOOL IDS (nguồn duy nhất: TOOL_IDS trong tool-ids.ts; ToolName suy ra từ registry) =====

type ToolRegistry = typeof TOOL_REGISTRY;

export type ToolName = ToolRegistry[keyof ToolRegistry]['id'];

// Tool chỉ có ở UI/workflow, agent không gọi trực tiếp.
export type UiOnlyToolName = ToolRegistry['receiveMessage']['id'];

export type DocToolName = Exclude<ToolName, UiOnlyToolName>;

// Compile-time guard: mọi id trong TOOL_IDS (trừ UI tag) phải có entry trong TOOL_REGISTRY.
type MissingRegistryToolId = Exclude<
  ToolId,
  ToolName | 'markdown' | 'thinking' | 'question'
>;
export const _toolIdsCoverageCheck: MissingRegistryToolId extends never ? true : never = true;

export const TOOL_DEFS = Object.values(TOOL_REGISTRY) as ToolDefinition[];

export const MCP_TOOLS: McpToolDefinition[] = TOOL_DEFS.filter((def) => def.mcp).map((def) => ({
  name: def.id,
  ...def.mcp!,
}));
const TOOL_DEF_BY_ID = new Map<string, ToolDefinition>(TOOL_DEFS.map((def) => [def.id, def]));


/** Tra definition theo id tool (chuỗi trong prompt/message, ví dụ 'read_file'). */
export const getToolDef = (id: string): ToolDefinition | undefined => TOOL_DEF_BY_ID.get(id);

/** Lọc tool theo cờ khai báo trong registry (giữ thứ tự khai báo). */
export const toolsWhere = (flag: 'isFile' | 'isReadOnlyAgent'): DocToolName[] =>
  TOOL_DEFS.filter((def) => def[flag]).map((def) => def.id as DocToolName);

export const FILE_TOOLS: DocToolName[] = toolsWhere('isFile');
export const READ_ONLY_AGENT_TOOLS: DocToolName[] = toolsWhere('isReadOnlyAgent');

export const isCollapsibleTool = (type: string): boolean => {
  const def = getToolDef(type);
  return !!def && !def.keepExpanded;
};

export const getFileMutationToolNames = (): string[] =>
  TOOL_DEFS.filter((def) => def.isFileMutation).map((def) => def.id);
