/**
 * Tool and UI tag IDs — nguồn duy nhất cho literal constants.
 * File này không import gì từ registry/implementation.
 */

// ===== TOOL IDS =====
export const TOOL_IDS = {
  READ_FILE: 'read_file',
  WRITE_TO_FILE: 'write_to_file',
  REPLACE_IN_FILE: 'replace_in_file',
  LIST_FILES: 'list_files',
  FIND_FILES: 'find_files',
  GREP: 'grep',
  DELETE_FILE: 'delete_file',
  RUN_COMMAND: 'run_command',
  READ_SKILL: 'read_skill',
  LIST_AGENTS: 'list_agents',
  CREATE_AGENT: 'create_agent',
  SEND_MESSAGE: 'send_message',
  RECEIVE_MESSAGE: 'receive_message',
  DELETE_AGENT: 'delete_agent',
  CONVERSATION_TITLE: 'conversation_title',
} as const;

export type ToolId = (typeof TOOL_IDS)[keyof typeof TOOL_IDS];

// ===== UI TAG IDS =====
export const UI_TAG_IDS = {
  MARKDOWN: 'markdown',
  THINKING: 'thinking',
  QUESTION: 'question',
} as const;

export type UiTagId = (typeof UI_TAG_IDS)[keyof typeof UI_TAG_IDS];

// ===== FILE MUTATION TOOL IDS =====
export const FILE_MUTATION_TOOL_IDS = {
  WRITE_TO_FILE: 'write_to_file',
  REPLACE_IN_FILE: 'replace_in_file',
  DELETE_FILE: 'delete_file',
} as const;

export type FileMutationToolId = (typeof FILE_MUTATION_TOOL_IDS)[keyof typeof FILE_MUTATION_TOOL_IDS];

// Alias for backward compatibility with public API
export type FileMutationToolName = FileMutationToolId;