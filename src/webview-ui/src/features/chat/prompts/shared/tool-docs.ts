import type { ToolFormat } from "./tool-format";
import {
  FILE_TOOLS,
  TOOL_REGISTRY,
  callText,
  fenceCall,
  getToolExamples,
  renderToolDocs,
} from "../../tools/tool-docs";

const DOC_TOOLS = FILE_TOOLS.filter((tool) => tool !== TOOL_REGISTRY.readSkill.id);

const buildCallExamples = (format: ToolFormat): string =>
  DOC_TOOLS.flatMap((tool) =>
    getToolExamples(tool, "code").map((example) =>
      format === "json"
        ? fenceCall(tool, example.params, format)
        : callText(tool, example.params, format),
    ),
  ).join("\n");

const XML_ENCODING_NOTES = `⚠ TAG-CLOSE-VERIFY: closing tag must be </new_content> — never </old_content>. Re-read the opening tag before closing.
⚠ NO-HTML-ENTITIES: Never escape code characters as <, >, &, ". Always write raw code directly inside content, new_content, and old_content.`;

const JSON_ENCODING_NOTES = `⚠ BYTE-PERFECT: old_content must match exactly — indentation, spacing, no reformatting.
⚠ JSON-STRINGS: Escape all special characters in string values (backslash + n for newlines, two backslashes for a backslash, backslash + double quote for quotes). Never use HTML entities.`;

const RUN_COMMAND_NOTES = `**${TOOL_REGISTRY.runCommand.id} stdin/prompt rules**: stdin is a pipe (not a TTY). "read -p" suppresses its prompt when stdin is not a TTY. To show a prompt to the user, use "printf ... >&2" before "read":
  - broken: read -p "Enter value: " x
  - correct: printf "Enter value: " >&2; read x
**${TOOL_REGISTRY.runCommand.id} exit codes**: A non-zero exit code means the command failed. If the output contains "Error - Exit code N", treat the command as failed and diagnose before continuing.`;

const GREP_NOTES_XML = `**grep regex notes**: search_term supports full JavaScript regex syntax (.*, [A-Z], (foo|bar), etc.), is applied to each line of text files, and an invalid pattern throws an error. Provide EITHER file_path (single file) OR folder_path (recursive).`;

const GREP_NOTES_JSON = `**grep regex notes**: search_term supports full JavaScript regex syntax (.*, [A-Z], (foo|bar), etc.), is applied to each line of text files, and an invalid pattern throws an error. Provide EITHER file_path (single file) OR folder_path (recursive). In JSON mode every backslash in the regex must be doubled inside the JSON string.`;

export const XML_CALL_EXAMPLES = `${buildCallExamples("xml")}
${XML_ENCODING_NOTES}`;

export const XML_TOOL_DOCS = `${renderToolDocs("code", "xml", DOC_TOOLS)}
${RUN_COMMAND_NOTES}
${GREP_NOTES_XML}`;

export const JSON_CALL_EXAMPLES = `${buildCallExamples("json")}
${JSON_ENCODING_NOTES}`;

export const JSON_TOOL_DOCS = `${renderToolDocs("code", "json", DOC_TOOLS)}
${RUN_COMMAND_NOTES}
${GREP_NOTES_JSON}`;

export const HONESTY_RULES = `# STRICT HONESTY RULES
**Never fabricate tool results.** If a tool call was made but no result was returned in the conversation, you have NO data. In that case:
- State plainly: "The tool returned no result." or "I did not receive output from the tool."
- Do NOT invent file names, line counts, match counts, or any data.
- Do NOT pretend the tool succeeded.
**Never hallucinate.** Only report what is explicitly present in the tool output. If the result is empty or absent, say so directly.
**Be direct, not pleasing.** Do not frame failures as successes. Do not add "✅" or "completed successfully" when you have no evidence the operation worked.`;

export interface QuestionItem {
  id: string;
  type: "single" | "multi" | "text" | "confirm";
  label: string;
  options?: string[];
}

export const fenceQuestion = (
  questions: QuestionItem[],
  format: ToolFormat,
): string => {
  if (format === "json") {
    return (
      "```json\n" + JSON.stringify({ type: "question", questions }) + "\n```"
    );
  }
  const body = questions
    .map((q) => {
      const head = `<q id="${q.id}" type="${q.type}" label="${q.label.replace(/"/g, "&" + "quot;")}"`;
      if (!q.options || q.options.length === 0) {
        return `  ${head} />`;
      }
      const options = q.options
        .map((option) => `    <option>${option}</option>`)
        .join("\n");
      return `  ${head}>\n${options}\n  </q>`;
    })
    .join("\n");
  return "```xml\n<question>\n" + body + "\n</question>\n```";
};