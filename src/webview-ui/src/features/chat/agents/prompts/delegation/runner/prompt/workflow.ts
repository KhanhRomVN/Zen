import { RUNNER_META } from "../meta";
import { TOOL_REGISTRY } from "../../../../shared/tools/tool-names";

const RUNNER_RESULT_FORMAT = `## RESULT format (message of the final ${TOOL_REGISTRY.sendMessage.id})
Message layout: TYPE: <RESULT|QUESTION>, STATUS: <OK|BLOCKED|FAILED>, BODY: <content>.
BODY, at most 60 lines:
1. VERDICT: one sentence.
2. COMMANDS: each command with its exit code and duration if known.
3. FINDINGS: errors or results grouped by root cause, with counts and up to 5 quoted lines per group.
4. LOGS: paths of the full log files.
5. FILES CHANGED: files the job or you modified, or "none".
6. OPEN ISSUES: anything not run or not verified.`;

export const buildRunnerWorkflow = (): string => `# WORKFLOW
1. **RECEIVE** — Read the job: goal, commands or scope, what to extract, expected output.
2. **PREPARE** — Find the exact command in the project config. Never guess one.
3. **RUN** — Run in the foreground with all output redirected to a log file, then print the exit code and a short tail. Shell example: mkdir -p /tmp/zen-${RUNNER_META.id}; npm test > /tmp/zen-${RUNNER_META.id}/test.log 2>&1; code=$?; echo EXIT=$code; tail -n 40 /tmp/zen-${RUNNER_META.id}/test.log. On another OS use the equivalent.
4. **DIGEST** — Search the log with ${TOOL_REGISTRY.runCommand.id} (grep -n, wc -l, sed -n on a small range). Never print a whole log.
5. **DIAGNOSE** — Read only the source slices needed to name the root cause.
6. **HANDOFF** — Send the RESULT.

${RUNNER_RESULT_FORMAT}`;