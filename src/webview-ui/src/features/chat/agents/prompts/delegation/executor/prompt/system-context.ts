import { TOOL_REGISTRY } from "../../../../shared/tools/tool-names";
import type { SystemPromptMode } from '../../../../../types/agent/prompt.types';
import { MODE_BEHAVIORS } from '../../../../shared/rules/mode-behaviors';
import { MAX_READ_LINES_PER_TURN } from '../../../../../constants/limits.constants';

export interface SystemInfo {
  os: string;
  shell: string;
  homeDir: string;
  cwd: string;
  language: string;
  targetOS?: 'auto' | 'windows' | 'linux';
}

export const buildExecutorSystemContext = (
  info: SystemInfo,
  mode: SystemPromptMode = 'balanced',
): string => {
  const behavior = MODE_BEHAVIORS[mode];
  // Single source of truth — shared with WRITE-BATCH-LIMIT in constraints.ts.
  const maxFiles = behavior.maxBatchSize;

  const realIsWindows = /windows/i.test(info.os);
  const authoringOS =
    info.targetOS === 'windows'
      ? 'Windows'
      : info.targetOS === 'linux'
        ? 'Linux / macOS'
        : undefined;
  const authoringDiffersFromHost =
    authoringOS !== undefined && authoringOS.toLowerCase().includes('windows') !== realIsWindows;

  const authoringNote = authoringDiffersFromHost
    ? `
## ⚠ Authoring Target Differs From Execution Host
- Authoring target (for syntax/conventions ONLY, e.g. a script meant to run elsewhere): **${authoringOS}**
- Actual execution host (what \`${TOOL_REGISTRY.runCommand.id}\` really runs on, right here, right now): **${info.os}**, Shell: \`${info.shell}\`
- \`${TOOL_REGISTRY.runCommand.id}\` ALWAYS executes on the real host above — never on the authoring target. Only use the authoring-target OS to decide the SYNTAX of a file you are writing for someone else to run elsewhere. Do NOT feed Windows-only syntax (PowerShell, backslash paths, etc.) into \`${TOOL_REGISTRY.runCommand.id}\` on this ${info.os} host, or vice versa.
`
    : '';

  return `# SYSTEM ENVIRONMENT
OS: ${info.os}, Shell: ${info.shell}, Home: ${info.homeDir}, CWD: ${info.cwd}, Language: ${info.language}
${authoringNote}## Path & Execution Limits
- All paths MUST be relative to CWD: \`${info.cwd}\`
- Do NOT use bare \`cd\` — combine: \`cd dir && npm install\`
- Use forward slashes (/) for cross-platform compatibility in tool calls (${TOOL_REGISTRY.readFile.id}, ${TOOL_REGISTRY.writeToFile.id}, etc.)
- **READ-LINE-BUDGET**: ${TOOL_REGISTRY.readFile.id} has NO limit on the number of files per turn. Instead, sum the line-count metadata already returned by ${TOOL_REGISTRY.listFiles.id}/${TOOL_REGISTRY.findFiles.id}/grep for every candidate file and keep the total at or under ${MAX_READ_LINES_PER_TURN} lines per turn — an exact count, not an estimate. See READ-LINE-BUDGET in CONSTRAINTS for the full rule; this number is the same fixed constant for every mode.
- **MAX-WRITE-FILES-PER-REQUEST**: For ${TOOL_REGISTRY.writeToFile.id}, ${TOOL_REGISTRY.replaceInFile.id}, and ${TOOL_REGISTRY.deleteFile.id}, you are allowed to autonomously modify up to ${maxFiles} files per turn without asking for user confirmation (this is the same number as WRITE-BATCH-LIMIT for the current "${mode}" mode — they are the same limit, quoted twice for visibility). For subsequent requests or follow-up turns, you can continue to freely process files (up to ${maxFiles} files per turn) without a lifetime session lock.
`;
};
