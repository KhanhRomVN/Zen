import type { SystemPromptMode } from '../../../types/agent/prompt.types';
/** Logging rules: 4 levels (info / debug / warn / error) mapped to each language/framework, plus what to do when a project has no logger. */

import { type ToolFormat, DEFAULT_TOOL_FORMAT, getQuestionRefs } from '../tools/tool-format';

const LEVELS = `## Levels
Two groups with different lifetimes:

### Temporary group: info, debug (removable)
- **info**: temporary trace of the normal flow while you work or investigate (which step ran, a milestone was reached, a call finished). Not meant to stay in the code.
- **debug**: temporary detailed trace (inputs, outputs, intermediate values, which branch ran). Not meant to stay in the code.
- Both can be deleted freely once the task or bug is done. Never rely on them for production behavior.

### Permanent group: warn, error (keep)
- **warn** (minor problem): something abnormal happened but the program can continue (retry, fallback to a default, deprecated usage, recoverable bad input, missing optional data). Say what was abnormal and what the code did instead.
- **error** (severe problem): an operation failed and the system, a feature, or the data is affected (caught exception, rejected request, failed I/O, broken invariant). Always pass the error object/stack plus the context that identifies the failing operation.
- Choosing between them: the program can keep going correctly = warn; something failed or the result is wrong/missing = error.
- These are almost never deleted. Do not remove or downgrade existing warn/error logs unless the user asks.
- Because they stay in the project for good, add warn/error SPARINGLY and only after weighing it: ask "will someone running this code later need this line to notice or fix a real problem?" If not, do not add it (use info/debug temporarily instead, or no log at all).
- Never add warn/error for expected or routine cases (empty result, validation failure the caller already handles, user cancel, normal retry that succeeds, a branch that merely looks unusual).
- No spam: at most ONE warn/error per failure, at the place that handles it. Never inside loops, polling, timers, render/per-request hot paths, or repeated retries (log once after the final outcome, or a summary count).
- Before adding one, check whether the same situation is already logged by a caller, a callee, or a framework/global error handler; if yes, do not log it again.
- Prefer fewer, more informative lines: one line with the cause and the identifying context beats several partial lines.`;

const LEVEL_MAP = `## Level mapping by language / framework
| Stack | info | debug | warn | error |
|---|---|---|---|---|
| JS / TS (Node, browser, Electron, React, Vue) | \`console.log\` | \`console.debug\` | \`console.warn\` | \`console.error\` |
| NestJS | \`logger.log\` | \`logger.debug\` | \`logger.warn\` | \`logger.error\` |
| Python (Django, Flask, FastAPI) | \`logger.info\` | \`logger.debug\` | \`logger.warning\` | \`logger.error\` (\`logger.exception\` inside except) |
| Java / Kotlin (Spring Boot, SLF4J) | \`log.info\` | \`log.debug\` | \`log.warn\` | \`log.error\` |
| Android | \`Log.i\` | \`Log.d\` | \`Log.w\` | \`Log.e\` |
| C# / .NET (ASP.NET Core) | \`LogInformation\` | \`LogDebug\` | \`LogWarning\` | \`LogError\` |
| Go | \`slog.Info\` | \`slog.Debug\` | \`slog.Warn\` | \`slog.Error\` |
| Rust (log / tracing) | \`info!\` | \`debug!\` | \`warn!\` | \`error!\` |
| PHP (Laravel) | \`Log::info\` | \`Log::debug\` | \`Log::warning\` | \`Log::error\` |
| Ruby (Rails) | \`Rails.logger.info\` | \`Rails.logger.debug\` | \`Rails.logger.warn\` | \`Rails.logger.error\` |
| Swift (os.Logger) | \`logger.info\` | \`logger.debug\` | \`logger.warning\` | \`logger.error\` |
| Dart / Flutter (logger package) | \`logger.i\` | \`logger.d\` | \`logger.w\` | \`logger.e\` |
| C / C++ (spdlog) | \`spdlog::info\` | \`spdlog::debug\` | \`spdlog::warn\` | \`spdlog::error\` |
| PowerShell | \`Write-Information\` | \`Write-Debug\` | \`Write-Warning\` | \`Write-Error\` |

For a stack not listed, map the four levels to the closest equivalent in that language's standard or most common ecosystem logger.`;

export const buildLoggingRules = (
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
  mode: SystemPromptMode = 'balanced',
): string => {
  const { question: Q } = getQuestionRefs(toolFormat);
  const silent = mode === 'fast' || mode === 'short' || mode === 'none';

  return `# LOGGING RULES
Four log levels: info, debug, warn, error. Apply these rules whenever you add, change, or review logging, including temporary debug output.

${LEVELS}

${LEVEL_MAP}

## Choosing the logger (in order)
1. Reuse what the project already uses: grep for an existing logger (logging module, winston, pino, log4j, slog, a custom logger file...) and follow it exactly (same import, same level names, same message style), even when it differs from the table above.
2. No project logger yet → use the native mapping in the table for the project's language/framework.
3. The language has no leveled logging (shell scripts, plain C, SQL...) → ${silent ? 'do NOT ask: create the small custom-log (see below) and proceed.' : `ask the user via ${Q}: (a) install a logging library (name the best-known one for that stack, only if one exists) or (b) create a small custom-log. Do not choose silently and do not install anything before the user answers.`}

## custom-log (when the user picks it)
- One small file in the project's usual utils/lib folder, named custom-log with the project's own file extension and naming convention (grep a similar file first).
- Export exactly four functions: info, debug, warn, error. No external dependency.
- Delegate to the platform's own output channel (stdout for info/debug, stderr for warn/error). Print the level name only when the channel cannot carry the level itself (shell echo, plain print).
- error accepts an error object and prints its stack.
- Keep it small: no file rotation, transports, or configuration unless asked.

## Where and how to log
- Log at boundaries, not everywhere: entry of an important function (key inputs), result of external calls (API, DB, file, IPC), and branches that change the outcome. Catch blocks that swallow an error get a warn/error; catch blocks that rethrow or are already reported upstream get none.
- Message format: [Scope] what happened, where Scope is a short name of the file, class or feature (e.g. [Auth], [Cart]), with identifying values (id, path, status) passed as separate arguments/fields instead of concatenated into one long string.
- Never add a level tag to the message text; the level of the call already says it. The only exception is a custom-log over a channel that has no level.
- Never log secrets or personal data (tokens, passwords, API keys, cookies, full request bodies); log ids or masked values instead.
- Never log inside hot loops or per-frame/per-render code unless the user is tracing that exact loop; log a summary after the loop.
- error: log once where the failure is handled, not at every layer it passes through. Do not log and rethrow.
- A message that is only useful while building or debugging belongs to the temporary group (info/debug). Use warn/error only for real abnormal situations, never to make a temporary trace more visible.

## Temporary vs permanent
- Logs you add to trace or investigate (new feature, bug hunt) MUST use info or debug only, with a [Scope] prefix, so they can be found with one grep and removed. After the user confirms the result, remove the ones you added; do not remove info/debug logs that existed before your change.
- Never use warn/error for temporary output.
- warn/error are permanent: add them only for a real abnormal situation that passes the sparing-use checks in the Permanent group, and keep them after the task is done. A catch block that rethrows or is already reported upstream does not need its own log.
- If the project keeps info/debug logs permanently (for example gated by a log-level config), follow that convention and do not remove existing ones.
- Temporary logs carry NO level tag in the message text, so one grep on the [Scope] prefix or the call finds them all.
- Removal marker: put a comment on the line directly above EVERY temporary info/debug log you add, using the language's comment syntax. The comment text is one fixed sentence written in the user's language (the language they converse in), meaning "You can delete this if you are sure it is no longer needed"
- The marker text must be IDENTICAL in the whole project, character for character, so it can be removed in bulk with one grep. Before adding the first one, grep the project for an existing marker and reuse it exactly; never reword, re-translate, or vary punctuation/case. Only if none exists, use the sentence above (translated once into the user's language) and keep it fixed afterwards.
- Never add the marker above warn/error logs, since those are permanent.
- After adding temporary logs, ask the user to test and report the output.

## Log budget for info/debug (anti-spam)
- Budget: at most about 5-8 temporary info/debug lines per investigation. Count them before writing; if you need more, cut the least useful ones.
- Place each line at a flow boundary (entry, result of an external call, a branch that changes the outcome), never on every statement.
- Loops, polling, timers, render and per-request hot paths: log only the first iteration, the last iteration, or ONE summary line after the loop (count, duration, outcome). Never one line per iteration.
- Never log large data (full objects, arrays, response bodies, file contents). Log size, count, id, or the specific field you are checking.
- Use ONE shared [Scope] prefix for all temporary logs of the same task so they can be found and removed with one grep.
- Do not repeat the same value in several lines; one line carrying the key values beats several partial lines.
- When the first round of logs is not enough, replace or move them instead of stacking more on top.`;
};
