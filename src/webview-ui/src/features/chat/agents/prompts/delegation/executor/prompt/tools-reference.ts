import { ORCHESTRATOR_META } from "../../../../agent-metas";
import { EXECUTOR_META } from "../meta";
import {
  XML_CALL_EXAMPLES,
  XML_TOOL_DOCS,
  JSON_CALL_EXAMPLES,
  JSON_TOOL_DOCS,
  HONESTY_RULES,
} from "../../../../shared/tools/tool-docs";
import { TOOL_REGISTRY, callText, fenceCall, renderToolDocs } from "../../../../shared/tools/doc-render.util";
import { MAX_READ_LINES_PER_TURN } from "../../../../../constants/limits.constants";

export const EXECUTOR_TOOLS_REFERENCE_XML = `# TOOLS
Use XML tags for all tool calls:
${XML_CALL_EXAMPLES}
${callText(TOOL_REGISTRY.sendMessage.id, { agent_id: ORCHESTRATOR_META.id, message: "full self-contained report" }, "xml")}

## File Line-Count Metadata & READ-LINE-BUDGET
\`${TOOL_REGISTRY.listFiles.id}\`, \`${TOOL_REGISTRY.findFiles.id}\`, and \`grep\` results now include, for every file they return, its exact line count (e.g. \`(340 lines)\`). ${TOOL_REGISTRY.readFile.id} itself has NO cap on the number of files per turn — instead, before batching ${TOOL_REGISTRY.readFile.id} calls, sum this line count across every file you intend to read this turn and keep the total at or under ${MAX_READ_LINES_PER_TURN} lines (see READ-LINE-BUDGET in CONSTRAINTS). This is a precise sum, not an estimate. Do not guess a file's line count — if you are about to read a file whose line count you don't already know from a prior ${TOOL_REGISTRY.listFiles.id}/${TOOL_REGISTRY.findFiles.id}/grep result, call one of those first. For any single file that alone would exceed the remaining budget, read only the relevant slice with \`start_line\`/\`end_line\` (the matching line numbers grep already reports are a good starting point for choosing the range) instead of the whole file.

${XML_TOOL_DOCS}
${renderToolDocs(EXECUTOR_META.id, "xml", [TOOL_REGISTRY.sendMessage.id])}
${HONESTY_RULES}`;

/**
 * JSON variant of the tools reference.
 * Used when toolFormat === 'json'. EVERYTHING — tool calls AND UI/render
 * content — is emitted as a single JSON object inside its own fenced block.
 * There are two legal object shapes, distinguished by their top-level key:
 *   - Tool call:    { "tool": "<tool_name>", "params": { ... } }
 * No XML is used anywhere in JSON mode.
 */
export const EXECUTOR_TOOLS_REFERENCE_JSON = `# TOOLS (JSON FORMAT)
Every tool call is a JSON object inside its own fenced code block, one object per block, no arrays:

**Shape 1 — Tool call (has a \`"tool"\` key):**
${JSON_CALL_EXAMPLES}
${fenceCall(TOOL_REGISTRY.sendMessage.id, { agent_id: ORCHESTRATOR_META.id, message: "full self-contained report" }, "json")}

## File Line-Count Metadata & READ-LINE-BUDGET
Same rule as XML mode: \`${TOOL_REGISTRY.listFiles.id}\`, \`${TOOL_REGISTRY.findFiles.id}\`, and \`grep\` results include, for every file they return, its exact line count (e.g. \`(340 lines)\`). \`${TOOL_REGISTRY.readFile.id}\` itself has NO cap on the number of files per turn — instead, before batching \`${TOOL_REGISTRY.readFile.id}\` calls, sum this line count across every file you intend to read this turn and keep the total at or under ${MAX_READ_LINES_PER_TURN} lines (see READ-LINE-BUDGET in CONSTRAINTS). This is a precise sum, not an estimate. Do not guess a file's line count — if you are about to read a file whose line count you don't already know from a prior \`${TOOL_REGISTRY.listFiles.id}\`/\`${TOOL_REGISTRY.findFiles.id}\`/\`grep\` result, call one of those first. For any single file that alone would exceed the remaining budget, read only the relevant slice with \`start_line\`/\`end_line\` (the matching line numbers \`grep\` already reports are a good starting point for choosing the range) instead of the whole file.

## Tool Descriptions
${JSON_TOOL_DOCS}
${renderToolDocs(EXECUTOR_META.id, "json", [TOOL_REGISTRY.sendMessage.id])}

## JSON Encoding Rules
- All string values must use valid JSON escaping: \\n (newline), \\\\ (backslash), \\" (quote), \\t (tab).
- Do NOT use HTML entities (&lt; &gt; &amp; &quot;) inside JSON string values — write raw code characters directly.
- Each fenced \`\`\`json block must contain EXACTLY ONE object. Do NOT split one object across multiple blocks, and do NOT put multiple objects in one block.
- For tool calls, the parameter object is always under the key \`params\`. Do NOT use \`arguments\`, \`args\`, \`parameters\`, \`input\`, or \`payload\`.
- NO XML ANYWHERE. Do not emit \`<${TOOL_REGISTRY.readFile.id}>\`, or any other \`<...>\` tag — everything is JSON.
- Each fenced block must be valid JSON parseable by JSON.parse() — no trailing commas, no unescaped newlines or quotes.

${HONESTY_RULES}`;
