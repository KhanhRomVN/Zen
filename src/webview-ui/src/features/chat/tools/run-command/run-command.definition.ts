import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, mutating, destructive } from '../mcp-schema.helpers';
import { parseRunCommand } from './run-command.parser';

export const runCommandTool = {
  id: TOOL_IDS.RUN_COMMAND,
  mcp: {
    title: 'Run Command',
    description:
      'Run a shell command in the project (default: project root). Returns the output once the command finishes.',
    inputSchema: {
      type: 'object',
      properties: {
        command: str('Shell command to execute'),
        folder_path: str('Working folder relative to project root (optional)'),
      },
      required: ['command'],
    },
    annotations: destructive,
  },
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

    },
  },
  parse: parseRunCommand,
  loadLogic: () => import('./run-command.logic'),
  loadExecutor: async ({ pendingToolResolvers, commandStartTimes, earlyCommandResults }) => {
    if (!pendingToolResolvers || !commandStartTimes || !earlyCommandResults) {
      console.error('RunCommandExecutor requires additional dependencies');
      return null;
    }
    const { RunCommandExecutor } = await import('./run-command.executor');
    return new RunCommandExecutor(pendingToolResolvers, commandStartTimes, earlyCommandResults);
  },
  loadRenderer: async () =>
    (await import('./run-command.renderer')).RunCommandRenderer,
} satisfies ToolDefinition;
