import type React from 'react';
import type { ToolExecutor } from '../types/executor.types';
import type { TagCategory, TagDefinition } from '../types/tag.types';
import type { ToolLogic } from './tool-logic';

// Parser phải đồng bộ (dùng trong lúc stream/parse response) nên giữ import tĩnh.
// Executor và Renderer được import động (code-split) qua loadExecutor / loadRenderer.
import { parseReadFile } from './read-file/read-file.parser';
import { parseReadSkill } from './read-skill/read-skill.parser';
import { parseDeleteFile } from './delete-file/delete-file.parser';
import { parseFindFiles } from './find-files/find-files.parser';
import { parseWriteToFile } from './write-to-file/write-to-file.parser';
import { parseReplaceInFile } from './replace-in-file/replace-in-file.parser';
import { parseListFiles } from './list-files/list-files.parser';
import { parseGrep } from './grep/grep.parser';
import { parseRunCommand } from './run-command/run-command.parser';
import { parseListAgents } from './list-agents/list-agents.parser';
import { parseCreateAgent } from './create-agent/create-agent.parser';
import { parseSendMessage } from './send-message/send-message.parser';
import { parseReceiveMessage } from './receive-message/receive-message.parser';
import { parseDeleteAgent } from './delete-agent/delete-agent.parser';

// ===== TOOL IDS (nguồn duy nhất: TOOL_REGISTRY.<key>.id) =====

type ToolRegistry = typeof TOOL_REGISTRY;

export type ToolName = ToolRegistry[keyof ToolRegistry]['id'];

// Tool chỉ có ở UI/workflow, agent không gọi trực tiếp.
export type UiOnlyToolName = ToolRegistry['receiveMessage']['id'];

export type DocToolName = Exclude<ToolName, UiOnlyToolName>;

export const TOOL_TIMEOUT = {
  default: 60000,
  agent: 20000,
  create: 15000,
  poll: 5000,
} as const;

// ===== TOOL DOC TYPES =====

export type ToolParams = Record<string, string | number>;

export type ToolRole = 'code' | 'executor' | 'planner' | 'reviewer' | 'tester' | 'orchestrator';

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
  category?: TagCategory;
  timeout?: number;
  features?: TagDefinition['features'];
  doc?: ToolDoc;
  isFile?: boolean;
  isReadOnlyAgent?: boolean;
  parse?: (inner: string) => Record<string, any>;
  loadExecutor?: (deps: ExecutorDeps) => Promise<ToolExecutor | null>;
  loadRenderer?: () => Promise<React.ComponentType<any>>;
  isFileMutation?: boolean;
  keepExpanded?: boolean;
  hideUntilApproved?: boolean;
  revertEffect?: 'undo' | 'restore' | 'remove';
  loadLogic?: () => Promise<{ default: ToolLogic }>;
}

export const TOOL_REGISTRY = {
  readFile: {
    id: 'read_file' as const,
    title: 'READ',
    timeout: TOOL_TIMEOUT.default,
    features: { showFileStats: true },
    isFile: true,
    isReadOnlyAgent: true,
    doc: {
      description:
        'Read a file. Optional start_line/end_line read only a slice. Always read a file before relying on its content.',
      examples: [
        { params: { file_path: 'path/to/file' }, note: 'whole file' },
        {
          params: { file_path: 'path/to/file', start_line: 1, end_line: 50 },
          note: 'slice of a large file',
        },
      ],
      roleDescriptions: {
        tester:
          'Read a file. Optional start_line/end_line read only a slice. Always read the code under test and a neighbouring test file before writing a test.',
      },
    },
    parse: parseReadFile,
    loadLogic: () => import('./read-file/read-file.logic'),
    loadExecutor: async () =>
      new (await import('./read-file/read-file.executor')).ReadFileExecutor(),
    loadRenderer: async () => (await import('./read-file/read-file.renderer')).ReadFileRenderer,
  },
  writeToFile: {
    id: 'write_to_file' as const,
    title: 'WRITE',
    timeout: TOOL_TIMEOUT.default,
    features: { showFileStats: true },
    isFile: true,
    doc: {
      description:
        'Create a NEW file with its full content. Never use it to modify an existing file.',
      examples: [
        {
          params: { file_path: 'path/to/file', content: 'full file content' },
          note: 'create a new file',
        },
      ],
      roleDescriptions: {
        tester:
          'Create a NEW test file (or fixture) with full content. Only for test files and test fixtures; never for source files. Use replace_in_file to change an existing file.',
      },
      roleExamples: {
        tester: [
          {
            params: {
              file_path: 'src/utils/slugify.test.ts',
              content: 'full test file content',
            },
            note: 'create a new test file',
          },
        ],
      },
    },
    parse: parseWriteToFile,
    keepExpanded: true,
    isFileMutation: true,
    hideUntilApproved: true,
    revertEffect: 'remove',
    loadLogic: () => import('./write-to-file/write-to-file.logic'),
    loadExecutor: async () =>
      new (await import('./write-to-file/write-to-file.executor')).WriteToFileExecutor(),
    loadRenderer: async () =>
      (await import('./write-to-file/write-to-file.renderer')).WriteToFileRenderer,
  },
  replaceInFile: {
    id: 'replace_in_file' as const,
    title: 'UPDATE',
    timeout: TOOL_TIMEOUT.default,
    features: { validateFuzzyMatch: true },
    isFile: true,
    doc: {
      description:
        'Replace an exact snippet of an existing file. old_content must match byte-for-byte (indentation and spacing included) and be as small as possible.',
      examples: [
        {
          params: {
            file_path: 'path/to/file',
            old_content: 'exact original',
            new_content: 'replacement',
          },
          note: 'edit an existing file',
        },
      ],
      roleDescriptions: {
        tester:
          'Replace one exact snippet in an existing TEST file. old_content must match byte-for-byte. Never use it on source files.',
      },
      roleExamples: {
        tester: [
          {
            params: {
              file_path: 'src/utils/slugify.test.ts',
              old_content: 'exact original',
              new_content: 'replacement',
            },
            note: 'edit an existing test',
          },
        ],
      },
    },
    parse: parseReplaceInFile,
    keepExpanded: true,
    isFileMutation: true,
    hideUntilApproved: true,
    revertEffect: 'undo',
    loadLogic: () => import('./replace-in-file/replace-in-file.logic'),
    loadExecutor: async () =>
      new (await import('./replace-in-file/replace-in-file.executor')).ReplaceInFileExecutor(),
    loadRenderer: async () =>
      (await import('./replace-in-file/replace-in-file.renderer')).ReplaceInFileRenderer,
  },
  listFiles: {
    id: 'list_files' as const,
    title: 'LIST',
    timeout: TOOL_TIMEOUT.default,
    isFile: true,
    isReadOnlyAgent: true,
    doc: {
      description:
        'List files and folders under a path (respects .gitignore); every file shows its exact line count. Omit depth for one level, or pass a number or max.',
      examples: [
        { params: { folder_path: 'path/to/folder' }, note: 'shallow listing' },
        {
          params: { folder_path: 'path/to/folder', depth: 'max' },
          note: 'full subtree',
        },
      ],
    },
    parse: parseListFiles,
    loadLogic: () => import('./list-files/list-files.logic'),
    loadExecutor: async () =>
      new (await import('./list-files/list-files.executor')).ListFilesExecutor(),
    loadRenderer: async () => (await import('./list-files/list-files.renderer')).ListFilesRenderer,
  },
  findFiles: {
    id: 'find_files' as const,
    title: 'FIND',
    timeout: TOOL_TIMEOUT.default,
    isFile: true,
    isReadOnlyAgent: true,
    doc: {
      description:
        'Find files by name or pattern (one name per call, respects .gitignore); every match shows its line count.',
      examples: [
        { params: { file_name: 'filename.ts' }, note: 'whole workspace' },
        {
          params: { file_name: '*.test.ts', folder_path: 'src/components' },
          note: 'scoped to a folder',
        },
      ],
      roleDescriptions: {
        tester:
          'Find files by name or pattern (one name per call, respects .gitignore); every match shows its line count. Use it to locate existing tests and test config.',
      },
      roleExamples: {
        tester: [
          { params: { file_name: '*.test.ts' }, note: 'whole workspace' },
          {
            params: { file_name: '*.spec.ts', folder_path: 'src/components' },
            note: 'scoped to a folder',
          },
        ],
      },
    },
    parse: parseFindFiles,
    loadLogic: () => import('./find-files/find-files.logic'),
    loadExecutor: async () =>
      new (await import('./find-files/find-files.executor')).FindFilesExecutor(),
    loadRenderer: async () => (await import('./find-files/find-files.renderer')).FindFilesRenderer,
  },
  grep: {
    id: 'grep' as const,
    title: 'GREP',
    timeout: TOOL_TIMEOUT.default,
    isFile: true,
    isReadOnlyAgent: true,
    doc: {
      description:
        "Case-insensitive JavaScript regex search inside files. Provide file_path OR folder_path. Results include line numbers and each file's line count.",
      examples: [
        {
          params: { search_term: 'import.*ContextMenu', folder_path: 'src' },
          note: 'search a folder',
        },
        {
          params: { search_term: 'export function', file_path: 'path/to/file' },
          note: 'search one file',
        },
      ],
      roleExamples: {
        tester: [
          {
            params: { search_term: 'describe\\(', folder_path: 'src' },
            note: 'find existing test suites',
          },
          {
            params: { search_term: 'export function', file_path: 'path/to/file' },
            note: 'list exports of one file',
          },
        ],
      },
    },
    parse: parseGrep,
    loadLogic: () => import('./grep/grep.logic'),
    loadExecutor: async () => new (await import('./grep/grep.executor')).GrepExecutor(),
    loadRenderer: async () => (await import('./grep/grep.renderer')).GrepRenderer,
  },
  deleteFile: {
    id: 'delete_file' as const,
    title: 'DELETE',
    timeout: TOOL_TIMEOUT.default,
    isFile: true,
    doc: {
      description: 'Delete a file.',
      examples: [{ params: { file_path: 'path/to/file' }, note: 'delete one file' }],
    },
    parse: parseDeleteFile,
    isFileMutation: true,
    revertEffect: 'restore',
    loadLogic: () => import('./delete-file/delete-file.logic'),
    loadExecutor: async () =>
      new (await import('./delete-file/delete-file.executor')).DeleteFileExecutor(),
    loadRenderer: async () =>
      (await import('./delete-file/delete-file.renderer')).DeleteFileRenderer,
  },
  runCommand: {
    id: 'run_command' as const,
    title: 'EXECUTE',
    timeout: TOOL_TIMEOUT.default,
    isFile: true,
    isReadOnlyAgent: true,
    doc: {
      description:
        'Execute a shell command in the workspace root (or in folder_path). stdin is a pipe, not a TTY. A non-zero exit code means failure: analyze stderr before continuing.',
      examples: [
        { params: { command: 'npm install date-fns' }, note: 'workspace root' },
        {
          params: { command: 'npx tsc --noEmit', folder_path: 'src' },
          note: 'inside a subfolder',
        },
      ],
      roleDescriptions: {
        planner:
          'Execute a shell command in the workspace root (or in folder_path). For the planner this is for INSPECTION ONLY: git status/diff/log, type-check, listing dependencies, reading config. Never run a command that changes files, installs packages, commits or touches git state. stdin is a pipe, not a TTY. A non-zero exit code means failure: analyze stderr before continuing.',
        reviewer:
          'Execute a shell command for INSPECTION ONLY: type check, lint, run existing tests, build, git status/diff/log. Never run commands that change files, install packages, commit or touch git state (npm/yarn/pnpm install, git add/commit/checkout/stash/reset, sed -i, rm, mv, > or >> redirects, prettier --write, eslint --fix). If unsure a command is non-mutating, do not run it and list it under NOTES. stdin is a pipe, not a TTY. A non-zero exit code means failure: analyze stderr before continuing.',
        tester:
          "Execute a shell command to RUN tests and checks: the project's test command, a single test file, type check, lint without fix flags. Never install packages, never change source files, never touch git state, never start a dev server or watch mode (use the single-run flag of the test runner). stdin is a pipe, not a TTY. A non-zero exit code means failure: analyze stderr before continuing.",
      },
      roleExamples: {
        planner: [
          { params: { command: 'git status --short' }, note: 'workspace root' },
          {
            params: { command: 'npx tsc --noEmit', folder_path: 'src' },
            note: 'inside a subfolder',
          },
        ],
        reviewer: [
          { params: { command: 'npx tsc --noEmit' }, note: 'type check' },
          {
            params: { command: 'npm test', folder_path: 'src' },
            note: 'run existing tests',
          },
        ],
        tester: [
          {
            params: { command: 'npx vitest run src/utils/slugify.test.ts' },
            note: 'run one test file once',
          },
          {
            params: { command: 'npm test', folder_path: 'src' },
            note: 'run the existing suite',
          },
        ],
      },
    },
    parse: parseRunCommand,
    keepExpanded: true,
    loadLogic: () => import('./run-command/run-command.logic'),
    loadExecutor: async ({ pendingToolResolvers, commandStartTimes, earlyCommandResults }) => {
      if (!pendingToolResolvers || !commandStartTimes || !earlyCommandResults) {
        console.error('RunCommandExecutor requires additional dependencies');
        return null;
      }
      const { RunCommandExecutor } = await import('./run-command/run-command.executor');
      return new RunCommandExecutor(pendingToolResolvers, commandStartTimes, earlyCommandResults);
    },
    loadRenderer: async () =>
      (await import('./run-command/run-command.renderer')).RunCommandRenderer,
  },
  readSkill: {
    id: 'read_skill' as const,
    title: 'READ SKILL',
    timeout: TOOL_TIMEOUT.agent,
    isFile: true,
    isReadOnlyAgent: true,
    doc: {
      description:
        "Read the full instructions of one installed skill by its skill_id (see Available Skills). Call it before acting whenever the task matches a skill's description.",
      examples: [{ params: { skill_id: 'skill_id' }, note: 'load one skill' }],
    },
    parse: parseReadSkill,
    loadLogic: () => import('./read-skill/read-skill.logic'),
    loadExecutor: async () =>
      new (await import('./read-skill/read-skill.executor')).ReadSkillExecutor(),
    loadRenderer: async () => (await import('./read-skill/read-skill.renderer')).ReadSkillRenderer,
  },
  listAgents: {
    id: 'list_agents' as const,
    title: 'LIST AGENTS',
    timeout: TOOL_TIMEOUT.agent,
    doc: {
      description:
        'List all agents with their type (executor/planner/reviewer/tester), name, id and status (idle/working/waiting/blocked). Call it before delegating to see who exists and who is free.',
      examples: [{ params: {}, note: 'no parameters' }],
    },
    parse: parseListAgents,
    loadExecutor: async () =>
      new (await import('./list-agents/list-agents.executor')).ListAgentsExecutor(),
    loadRenderer: async () =>
      (await import('./list-agents/list-agents.renderer')).ListAgentsRenderer,
  },
  createAgent: {
    id: 'create_agent' as const,
    title: 'CREATE AGENT',
    timeout: TOOL_TIMEOUT.create,
    doc: {
      description:
        "Create an agent. Required: agent_id (unique snake_case identifier: lowercase letters, digits and underscores, starting with a letter), agent_type (executor|planner|reviewer|tester) and agent_name (human-readable); nothing else. Choose an agent_id that is not used by any agent in list_agents; send_message and delete_agent address the agent by this id. The agent only becomes available in a later turn: end the turn right after this call with NO text after it (no markdown, no 'agent created' message: the agent does not exist yet and the result arrives next turn), then confirm with list_agents before send_message.",
      examples: [
        {
          params: {
            agent_id: 'code_writer',
            agent_type: 'executor',
            agent_name: 'Code Writer',
          },
          note: "create an executor named 'Code Writer' with id 'code_writer'",
        },
        {
          params: {
            agent_id: 'task_planner',
            agent_type: 'planner',
            agent_name: 'Task Planner',
          },
          note: "create a planner named 'Task Planner' with id 'task_planner'",
        },
      ],
    },
    parse: parseCreateAgent,
    loadExecutor: async () =>
      new (await import('./create-agent/create-agent.executor')).CreateAgentExecutor(),
    loadRenderer: async () =>
      (await import('./create-agent/create-agent.renderer')).CreateAgentRenderer,
  },
  sendMessage: {
    id: 'send_message' as const,
    title: 'SEND MESSAGE',
    timeout: TOOL_TIMEOUT.agent,
    isReadOnlyAgent: true,
    doc: {
      description: 'Send a message to one agent by agent_id. Required: agent_id and message.',
      examples: [
        {
          params: { agent_id: 'orchestrator', message: 'full self-contained report' },
          note: 'send a message',
        },
      ],
      roleDescriptions: {
        executor:
          'Send your report to the orchestrator. agent_id MUST be orchestrator: you can talk to no other agent and never to the user. Call it exactly once per task, as the LAST call of the turn, after every other tool call has returned. The message must be self-contained: the orchestrator cannot see your tool results. Message layout: TYPE: <RESULT|QUESTION>, STATUS: <OK|BLOCKED>, BODY: <content>.',
        planner:
          'Send your final message to the orchestrator. agent_id MUST be orchestrator: you can talk to no other agent and never to the user. Use it exactly once per turn, as the LAST call, after all other tool calls are finished. The message is your PLAN, or a BLOCKED/QUESTION message. It must be self-contained: the orchestrator cannot see your tool results.',
        reviewer:
          'Send your final review to the orchestrator. agent_id MUST be orchestrator: you can talk to no other agent and never to the user. Use it exactly once per turn, as the LAST call, after all other tool calls are finished. The message must be self-contained: the orchestrator cannot see your tool results.',
        tester:
          'Send your final report to the orchestrator. agent_id MUST be orchestrator: you can talk to no other agent and never to the user. Use it exactly once per turn, as the LAST call, after all other tool calls are finished. The message must be self-contained: the orchestrator cannot see your tool results.',
        orchestrator:
          "Send a message to one agent by agent_id. Required: agent_id and message. The message follows the Message format in WORKFLOW and is self-contained: the agent cannot see your context or your tool results. The agent's reply arrives later as an incoming message; never predict it. Optional: delay_seconds (integer, max 600) delivers the message later; use it only to retry an agent after a request error.",
      },
      roleExamples: {
        executor: [
          {
            params: {
              agent_id: 'orchestrator',
              message: 'TYPE: RESULT\nSTATUS: OK\nBODY:\n1. DONE: ...',
            },
            note: 'report to the orchestrator',
          },
        ],
        planner: [
          {
            params: {
              agent_id: 'orchestrator',
              message: 'TYPE: PLAN\nSTATUS: OK\nBODY:\n1. GOAL: ...\n2. FILES: ...',
            },
            note: 'deliver the plan',
          },
        ],
        reviewer: [
          {
            params: {
              agent_id: 'orchestrator',
              message:
                'FROM: reviewer\nTO: orchestrator\nTYPE: REVIEW\nSTATUS: OK\nBODY:\n1. VERDICT: APPROVED.\n2. DEFECTS: none.\n3. NOTES: ...\n4. CHECKS RUN: ...',
            },
            note: 'report review to orchestrator',
          },
        ],
        tester: [
          {
            params: {
              agent_id: 'orchestrator',
              message:
                'FROM: tester\nTO: orchestrator\nTYPE: TEST_REPORT\nSTATUS: OK\nBODY:\n1. VERDICT: PASS.\n2. TESTS WRITTEN: ...\n3. FAILURES: none.\n4. COMMANDS RUN: ...',
            },
            note: 'report test results to orchestrator',
          },
        ],
        orchestrator: [
          {
            params: {
              agent_id: 'task_planner',
              message:
                'TYPE: TASK\nGOAL: plan JWT authentication for the API.\nCONTEXT: src/auth/; follow the pattern in src/auth/session.ts.\nINPUT: none\nEXPECTED OUTPUT: a PLAN.',
            },
            note: "send a task to the agent with id 'task_planner'",
          },
          {
            params: {
              agent_id: 'code_writer',
              message:
                'TYPE: PLAN\nGOAL: implement the authentication endpoints.\nCONTEXT: follow the existing project conventions.\nINPUT: [the full PLAN copied from the planner]\nEXPECTED OUTPUT: a RESULT.',
            },
            note: "send the approved plan to 'code_writer'",
          },
          {
            params: {
              agent_id: 'code_writer',
              message:
                'TYPE: TASK\nGOAL: continue the unfinished task.\nCONTEXT: your last request failed with a rate limit.\nINPUT: [the original task]\nEXPECTED OUTPUT: a RESULT.',
              delay_seconds: 60,
            },
            note: "retry 'code_writer' in 60 seconds after its TYPE: ERROR report",
          },
        ],
      },
    },
    parse: parseSendMessage,
    loadExecutor: async () =>
      new (await import('./send-message/send-message.executor')).SendMessageExecutor(),
    loadRenderer: async () =>
      (await import('./send-message/send-message.renderer')).SendMessageRenderer,
  },
  receiveMessage: {
    id: 'receive_message' as const,
    title: 'RECEIVE MESSAGE',
    timeout: TOOL_TIMEOUT.poll,
    parse: parseReceiveMessage,
    loadExecutor: async () =>
      new (await import('./receive-message/receive-message.executor')).ReceiveMessageExecutor(),
    loadRenderer: async () =>
      (await import('./receive-message/receive-message.renderer')).ReceiveMessageRenderer,
  },
  deleteAgent: {
    id: 'delete_agent' as const,
    title: 'DELETE AGENT',
    timeout: TOOL_TIMEOUT.agent,
    doc: {
      description:
        'Delete a sub-agent by agent_id (the id shown by list_agents). Its pending work is cancelled and its reply will not arrive. The orchestrator cannot be deleted. Required: agent_id.',
      examples: [
        {
          params: { agent_id: 'task_planner' },
          note: "delete the agent with id 'task_planner'",
        },
      ],
    },
    parse: parseDeleteAgent,
    loadExecutor: async () =>
      new (await import('./delete-agent/delete-agent.executor')).DeleteAgentExecutor(),
    loadRenderer: async () =>
      (await import('./delete-agent/delete-agent.renderer')).DeleteAgentRenderer,
  },
  conversationTitle: {
    id: 'conversation_title' as const,
    title: 'TITLE',
    category: 'ui',
    doc: {
      description:
        "Set or refresh the conversation title (short, specific, in the user's language). Call it on the first response and whenever the task changes.",
      examples: [{ params: { title: 'Fix login bug' }, note: 'set the title' }],
    },
    loadExecutor: async () =>
      new (
        await import('./conversation-title/conversation-title.executor')
      ).ConversationTitleExecutor(),
  },
} satisfies Record<string, ToolDefinition>;

export const TOOL_DEFS = Object.values(TOOL_REGISTRY) as ToolDefinition[];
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
