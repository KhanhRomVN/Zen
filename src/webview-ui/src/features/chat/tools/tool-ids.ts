/**
 * ------------------------------------------------------------------
 * Tool IDs
 * ------------------------------------------------------------------
 * Nguồn duy nhất cho các literal id của tool và UI tag. File này không
 * import gì từ registry hay implementation để tránh vòng phụ thuộc.
 *
 * Main constants:
 * - TOOL_IDS               : Id của các tool (gồm cả markdown, thinking, question)
 * - FileMutationToolId     : Kiểu id của các tool thay đổi file (suy ra từ TOOL_IDS)
 * ------------------------------------------------------------------
 */

// ─── Constants ──────────────────────────────────────────────────────────
// ── Tool IDs ──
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
  MARKDOWN: 'markdown',
  THINKING: 'thinking',
  QUESTION: 'question',
} as const;

export type ToolId = (typeof TOOL_IDS)[keyof typeof TOOL_IDS];

// ===== FILE MUTATION TOOL IDS =====
export type FileMutationToolId =
  (typeof TOOL_IDS)['WRITE_TO_FILE' | 'REPLACE_IN_FILE' | 'DELETE_FILE'];

// Alias for backward compatibility with public API
export type FileMutationToolName = FileMutationToolId;