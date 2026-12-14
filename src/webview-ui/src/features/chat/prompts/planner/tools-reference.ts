
import { DEFAULT_TOOL_FORMAT } from "../shared/types";
import type { ToolFormat } from "./types";
import { MAX_READ_LINES_PER_TURN } from "./types";
import {
  READ_ONLY_AGENT_TOOLS,
  TOOL_REGISTRY,
  callText as sharedCallText,
  fenceCall as sharedFenceCall,
  renderToolDocs,
  tick,
  type DocToolName,
  type ToolParams,
} from "../../tools/tool-docs";

export type PlannerToolName = DocToolName;
export type { ToolParams };

export const PLANNER_TOOLS: PlannerToolName[] = READ_ONLY_AGENT_TOOLS;

export { tick };

export const callText = (
  name: PlannerToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedCallText(name, params, format);

export const fenceCall = (
  name: PlannerToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedFenceCall(name, params, format);

const LINE_BUDGET_NOTE = `## File Line-Count Metadata & READ-LINE-BUDGET
${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id} and grep results include the exact line count of every file they return. Before batching ${TOOL_REGISTRY.readFile.id} calls, sum those counts and keep the total at or under ${MAX_READ_LINES_PER_TURN} lines per turn; read oversized files as a slice with start_line/end_line. Never guess a line count: call ${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id} or grep first.`;

export const buildPlannerToolsReference = (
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
    `The planner only plans. It has read-only exploration tools, ${TOOL_REGISTRY.runCommand.id} for inspection only, and ${TOOL_REGISTRY.sendMessage.id} to reach the orchestrator. It has no write, edit, delete, git-commit or conversation-title tools. It can load installed skills with ${TOOL_REGISTRY.readSkill.id}.`,
    how,
    jsonNote,
    LINE_BUDGET_NOTE,
    renderToolDocs("planner", toolFormat, PLANNER_TOOLS),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
};