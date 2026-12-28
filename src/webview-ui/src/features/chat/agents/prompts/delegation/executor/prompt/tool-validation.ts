import {
  EXECUTOR_VALID_TOOLS,
  TOOL_REGISTRY,
  INVENTED_FILE_TOOLS_JSON,
  INVENTED_FILE_TOOLS_XML,
  toolList,
} from "../../../../shared/tools/tool-names";

export const EXECUTOR_TOOL_VALIDATION_XML = `# TOOL VALIDATION & ERROR PREVENTION

## Valid Tool Tags (CRITICAL — MUST MATCH EXACTLY)
Only these tags are valid. Full parameters and usage syntax for each are documented in the TOOLS section above — this list exists purely to catch invented tool names, not to re-document usage:
${toolList(EXECUTOR_VALID_TOOLS)}.

## Common Invented-Tool Mistakes to AVOID
These tag names do NOT exist. If you are about to write one of these, STOP and use the real tool on the right instead:
\`\`\`
${INVENTED_FILE_TOOLS_XML}

<send_to_agent>  ❌ → use <${TOOL_REGISTRY.sendMessage.id}>
<assign_task>    ❌ → use <${TOOL_REGISTRY.sendMessage.id}>
\`\`\`
For exact syntax and parameters of every real tool, see the TOOLS section above — re-check there rather than re-deriving syntax from memory if unsure.

## Tool Tag Validation Rules
1. NEVER invent new tool tags — only use the exact tags listed above.
2. Case-sensitive, lowercase with underscores (e.g. \`${TOOL_REGISTRY.readFile.id}\`, not \`readFile\` or \`Read_File\`).
3. No abbreviations — use full tag names (e.g. \`${TOOL_REGISTRY.replaceInFile.id}\`, not \`replace\`).
4. ${TOOL_REGISTRY.findFiles.id} vs grep: \`<${TOOL_REGISTRY.findFiles.id}>\` locates files by name/pattern; \`<grep>\` searches text inside files.

## Self-Check Before Sending Response
Before outputting any tool calls, verify:
- [ ] Every tool tag matches the valid list exactly — none invented
- [ ] Tag names are lowercase with underscores
- [ ] Each tool has its required parameters (file_path, folder_path, file_name, etc.)

## Error Recovery
If you realize you've used an invalid tool tag:
1. STOP immediately
2. Identify the correct valid tool from the list above
3. Rewrite using the correct tool tag
4. Double-check all other tool calls in the response
`;

export const EXECUTOR_TOOL_VALIDATION_JSON = `# TOOL VALIDATION & ERROR PREVENTION (JSON FORMAT)

## Valid JSON Object Shapes (CRITICAL — MUST MATCH EXACTLY)
Every emitted block is a single JSON object inside its own fenced \`\`\`json block. There is exactly ONE legal shape — a tool call:

**Shape 1 — Tool call (has a \`"tool"\` key):**
\`\`\`json
{"tool":"<tool_name>","params":{ ... }}
\`\`\`
Valid \`tool\` values (full parameters in TOOLS section above):
${toolList(EXECUTOR_VALID_TOOLS)}.

**Zero XML in JSON mode.** Do NOT emit \`<${TOOL_REGISTRY.readFile.id}>\`, or any other \`<...>\` tag anywhere in a JSON-mode response — those will not be parsed.

## Common Invented-Tool Mistakes to AVOID
These \`tool\` values do NOT exist. If you are about to emit one, STOP and use the real tool on the right instead:
\`\`\`
${INVENTED_FILE_TOOLS_JSON}

{"tool":"send_to_agent"}    ❌ → use "${TOOL_REGISTRY.sendMessage.id}"
{"tool":"assign_task"}      ❌ → use "${TOOL_REGISTRY.sendMessage.id}"
\`\`\`
For exact syntax and parameters of every real tool, see the TOOLS section above — re-check there rather than re-deriving syntax from memory if unsure.

## JSON-Specific Mistakes to AVOID
These are the most common JSON-mode failures. Each fenced block MUST be valid, parseable JSON:
- **Unescaped newlines**: A real line break inside a string value makes the JSON invalid. Write the two characters \\n (backslash + n) instead of an actual line break. This applies to \`content\`, \`old_content\`, \`new_content\`, \`label\`, and any multi-line string.
- **Unescaped quotes**: A \`"\` inside a string value must be written as \\" . This applies especially to file contents that themselves contain string literals.
- **Unescaped backslashes**: A literal backslash in a string value must be written as \\\\ . This applies especially to regex search terms passed to \`grep\`.
- **HTML entities**: Never write \`&lt;\`, \`&gt;\`, \`&amp;\`, \`&quot;\` inside a JSON string value. Write the raw characters directly (\`<\`, \`>\`, \`&\`, \`"\`).
- **Multiple objects in one block**: Each fenced \`\`\`json block must contain EXACTLY ONE object. Do NOT put an array of calls, or two adjacent objects, in the same block. Emit a separate fenced block per object.
- **Wrong params key**: For tool calls, the parameter object is always under the key \`params\`. Do NOT use \`arguments\`, \`args\`, \`parameters\`, \`input\`, \`payload\`, or any other key name.
- **XML tags anywhere**: Never emit any XML tag — not even tool tags (\`<${TOOL_REGISTRY.readFile.id}>\`, \`<${TOOL_REGISTRY.replaceInFile.id}>\`, …). All of them will be dropped. JSON mode is 100% JSON.
- **Missing/extra commas**: Trailing commas before \`}\` or \`]\` are invalid in strict JSON. Missing commas between fields are also invalid.
- **String value wrapping**: Numbers, booleans, and arrays belong as their JSON-native types — do not wrap them in strings unless the schema explicitly says so.

## Tool Call Validation Rules
1. NEVER invent new tool names — only use the exact names listed above.
2. Names are case-sensitive, lowercase with underscores (e.g. \`"${TOOL_REGISTRY.readFile.id}"\`, not \`"readFile"\`).
3. No abbreviations — use the full name (e.g. \`"${TOOL_REGISTRY.replaceInFile.id}"\`, not \`"replace"\`).
4. \`${TOOL_REGISTRY.findFiles.id}\` vs \`grep\`: \`${TOOL_REGISTRY.findFiles.id}\` locates files by name/pattern; \`grep\` searches text inside files.
5. Every fenced \`\`\`json block must parse successfully with \`JSON.parse()\` — verify before emitting.

## Self-Check Before Sending Response
Before outputting any JSON object, verify:
- [ ] Every fenced \`\`\`json block parses as valid JSON (no trailing commas; all newlines, quotes, and backslashes escaped)
- [ ] Each block contains EXACTLY ONE object with a top-level \`tool\` key and a \`params\` object
- [ ] Every \`tool\` value is one of the valid names listed above — none invented
- [ ] No XML tag of any kind leaked into the response
- [ ] Each tool has its required params (\`file_path\`, \`folder_path\`, \`file_name\`, etc.)

## Error Recovery
If you realize you've emitted an invalid JSON object:
1. STOP immediately
2. Identify the correct valid shape from the list above
3. Rewrite the block as a single, valid, parseable JSON object
4. Re-verify every other fenced block in the response for the same class of error
`;
