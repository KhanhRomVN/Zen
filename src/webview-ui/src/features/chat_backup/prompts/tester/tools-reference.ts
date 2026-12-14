import { DEFAULT_TOOL_FORMAT, MAX_READ_LINES_PER_TURN } from "../shared/types";
import type { ToolFormat } from "./types";
import {
  TOOL_REGISTRY,
  callText as sharedCallText,
  fenceCall as sharedFenceCall,
  renderToolDocs,
  tick,
  type DocToolName,
  type ToolParams,
} from "../../tools/tool-docs";

export type TesterToolName = DocToolName;
export type { ToolParams };

export const TESTER_TOOLS: TesterToolName[] = [
  TOOL_REGISTRY.readFile.id,
  TOOL_REGISTRY.writeToFile.id,
  TOOL_REGISTRY.replaceInFile.id,
  TOOL_REGISTRY.listFiles.id,
  TOOL_REGISTRY.findFiles.id,
  TOOL_REGISTRY.grep.id,
  TOOL_REGISTRY.runCommand.id,
  TOOL_REGISTRY.readSkill.id,
  TOOL_REGISTRY.sendMessage.id,
];

export const HANDOFF_TOOL: TesterToolName = TOOL_REGISTRY.sendMessage.id;
export const HANDOFF_AGENT = "orchestrator";

export { tick };

export const callText = (
  name: TesterToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedCallText(name, params, format);

export const fenceCall = (
  name: TesterToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedFenceCall(name, params, format);

const LINE_BUDGET_NOTE = `## File Line-Count Metadata & READ-LINE-BUDGET
${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id} and grep results include the exact line count of every file they return. Before batching ${TOOL_REGISTRY.readFile.id} calls, sum those counts and keep the total at or under ${MAX_READ_LINES_PER_TURN} lines per turn; read oversized files as a slice with start_line/end_line. Never guess a line count: call ${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id} or grep first.`;

export const buildTesterToolsReference = (
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
): string => {
  const how =
    toolFormat === "json"
      ? "Every tool call is one JSON object in its own fenced json block: " +
        tick('{"tool":"<name>","params":{...}}') +
        "."
      : "Every tool call is one XML tag, for example " +
        tick(callText(TOOL_REGISTRY.readFile.id, { file_path: "path" }, "xml")) +
        ".";
  const jsonNote =
    toolFormat === "json"
      ? "⚠ JSON-STRINGS: escape every newline as backslash + n, every double quote as backslash + double quote and every backslash as two backslashes. Never use HTML entities. One object per fenced json block."
      : "";
  return [
    toolFormat === "json" ? "# TOOLS (JSON FORMAT)" : "# TOOLS",
    `The tester reads code, writes and edits TEST files only, and runs tests with ${TOOL_REGISTRY.runCommand.id}. It has no delete or revert tools. The tester can only communicate with the orchestrator via ${TOOL_REGISTRY.sendMessage.id}.`,
    how,
    jsonNote,
    LINE_BUDGET_NOTE,
    renderToolDocs("tester", toolFormat, TESTER_TOOLS),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
};