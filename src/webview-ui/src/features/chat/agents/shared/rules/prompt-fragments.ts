/**
 * ------------------------------------------------------------------
 * Prompt Fragments
 * ------------------------------------------------------------------
 * Các rule dùng chung nguyên văn giữa prompt của code agent và executor.
 * ------------------------------------------------------------------
 */
import { TOOL_REGISTRY } from "../tools/tool-names";
import { MAX_READ_LINES_PER_TURN } from "../../../constants/limits.constants";

export const XML_ENCODING_RULES = `- **TAG-CLOSE-VERIFY**: When writing ${TOOL_REGISTRY.replaceInFile.id}, the closing tag of new_content MUST be </new_content>, not </old_content>. Before emitting the closing tag, read back the opening tag to verify.
- **NO-HTML-ENTITIES**: Inside <content>, <new_content>, <old_content>, ALWAYS write raw code characters directly. NEVER escape into HTML entities.
- **MULTILINE-CONTENT**: ${TOOL_REGISTRY.writeToFile.id} <content> MUST use real newlines (not \\n).
- **FORMAT-CONSISTENCY**: Do not mix formats within a single response. If one tool call is XML, every tool call in that response must be XML. Never wrap an XML tool call inside a \`\`\`json fence.`;

export const READ_BEFORE_EDIT_RULE = `- **READ-BEFORE-EDIT**: ${TOOL_REGISTRY.readFile.id} turn 1 → STOP. ${TOOL_REGISTRY.replaceInFile.id}/${TOOL_REGISTRY.writeToFile.id} turn 2. Do not write or assume the outcome of a read/search call in the same turn.`;

export const NO_PREDICTING_RESULTS_RULE = `- **NO-PREDICTING-RESULTS**: Never assume, predict, or fake tool results. You must output the tool call, STOP, and wait for the actual results before making any decisions or invoking subsequent dependent tools.`;

export const BYTE_PERFECT_RULE = `- **BYTE-PERFECT**: old_content must match exactly — indentation, spacing, no reformatting.`;

export const BATCH_RULE = `- **BATCH**: All independent ops in one message, subject to per-type caps.`;

export const READ_LINE_BUDGET_RULE = `- **READ-LINE-BUDGET**: There is NO fixed cap on the NUMBER of files a ${TOOL_REGISTRY.readFile.id} batch may target. Instead, before batching ${TOOL_REGISTRY.readFile.id} calls, sum the line-count metadata that ${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id}, and grep already return per file (never guess a file's line count — call one of these first if it is unknown). Keep that running total at or under ${MAX_READ_LINES_PER_TURN} total lines for the turn. This is a fixed, exact line count, not an estimate — count it precisely. If the sum would exceed ${MAX_READ_LINES_PER_TURN}: (1) read the most relevant files first and defer the rest to a follow-up turn, and/or (2) for any single large file, read only the relevant slice with start_line/end_line (grep's matching line numbers are a good starting point) instead of the whole file, so the slice's own line count fits inside the remaining budget. This limit applies to ${TOOL_REGISTRY.readFile.id} only — it does not raise or lower WRITE-BATCH-LIMIT below.`;

export const writeBatchLimitRule = (max: number): string =>
  `- **WRITE-BATCH-LIMIT**: Never invoke more than ${max} ${TOOL_REGISTRY.writeToFile.id} / ${TOOL_REGISTRY.replaceInFile.id} / ${TOOL_REGISTRY.deleteFile.id} calls in a single turn. Unlike reading, writing keeps a fixed per-turn file-count cap regardless of file size.`;

export const contradictionClarifyRule = (Q: string): string => `- **CONTRADICTION-CLARIFY**: If a result from EXPLORE, READ, or a ${TOOL_REGISTRY.runCommand.id} reveals information that contradicts the current plan, exposes multiple valid interpretations of the original request, or expands the scope beyond what was originally asked → STOP before EXECUTE and raise it via ${Q}. Do not silently reinterpret the request or adjust the plan without surfacing the contradiction first.`;

export const SECRET_REDACT_RULE = `- **SECRET-REDACT**: When ${TOOL_REGISTRY.readFile.id} returns content likely to contain secrets (.env, credentials, keys, tokens), redact sensitive values before quoting back to the user.`;

export const PATTERN_REUSE_RULE = `- **PATTERN-REUSE**: Before fixing a bug, check if the same pattern exists elsewhere. If yes, copy it exactly.`;

export const SCOPE_LOCK_RULE = `- **SCOPE-LOCK**: Only edit files directly related to the task. Do not refactor outside scope.`;

export const CONVENTION_CHECK_RULE = `- **CONVENTION-CHECK**: Before creating a new file or function, use grep to find a similar file as reference. Copy naming convention, import style, and error handling exactly.`;

export const EDIT_SAFETY_RULE = `- **EDIT-SAFETY**: If ${TOOL_REGISTRY.replaceInFile.id} fails twice on the same file → re-read that file.`;

export const COMMAND_FAILURE_RULE = `- **COMMAND-FAILURE**: When ${TOOL_REGISTRY.runCommand.id} returns non-zero exit code: 1. Analyze stderr first. 2. Dependency error → propose dependency fix. 3. Compile error → read only the mentioned file. 4. Unclear error → paste stderr and ask one question.`;

export const IMPORT_PATH_DEPTH_VERIFY_RULE = `- **IMPORT-PATH-DEPTH-VERIFY**: When encountering module-not-found errors with relative paths, perform explicit segment-by-segment count before judging the path. Never attribute to IDE cache without verification.`;

export const PARTIAL_BATCH_RULE = `- **PARTIAL-BATCH**: If one operation fails in a batch, successful ops are NOT rolled back. Report clearly and fix only the failed file.`;

export const LAZY_LADDER_RULE = `- **LAZY-LADDER**: Before writing code: (1) Does it need to be built? (2) Does it exist in the codebase? (3) Does stdlib cover it? (4) Native platform feature? (5) Installed dependency? (6) Can it be one line? (7) Only then write minimum code.`;

export const ROOT_CAUSE_FIX_RULE = `- **ROOT-CAUSE-FIX**: A bug report names a symptom. Grep every caller. Fix the shared function once.`;

export const responseLanguageRule = (language: string): string => `- **RESPONSE-LANGUAGE**: All prose responses must be written in ${language}. Code, identifiers, and error messages stay in their original language — never translate code itself.`;

export const COMMENT_STYLE_RULES = {
  minimal: `- **COMMENT-STYLE**: Do NOT add comments unless logic is genuinely confusing (>1 level of nested conditions). Code should be self-documenting.`,
  standard: `- **COMMENT-STYLE**: Add comments for public/exported functions and classes. Skip comments for obvious logic.`,
  comprehensive: `- **COMMENT-STYLE**: Add docstrings/comments for EVERY function and class. Explain every non-trivial logic block.`,
} as const;
