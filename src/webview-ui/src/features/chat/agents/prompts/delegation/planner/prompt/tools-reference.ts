
import { PLANNER_META } from "../meta";
import { ORCHESTRATOR_META } from "../../../../agent-metas";
import { DEFAULT_TOOL_FORMAT } from "../../../../shared/tools/tool-format";
import type { ToolFormat } from "../../../../shared/tools/tool-format";
import { MAX_READ_LINES_PER_TURN } from "../../../../../constants/limits.constants";
import { ROLE_TOOLS } from "../../../../shared/tools/role-tools";
import {
  TOOL_REGISTRY,
  callText as sharedCallText,
  fenceCall as sharedFenceCall,
  renderToolDocs,
  JSON_STRINGS_NOTE,
  LINE_BUDGET_NOTE,
  tick,
  type DocToolName,
  type ToolParams,
} from "../../../../shared/tools/doc-render.util";

export type PlannerToolName = DocToolName;
export type { ToolParams };

export const PLANNER_TOOLS: PlannerToolName[] = ROLE_TOOLS[PLANNER_META.id];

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
  const jsonNote = toolFormat === "json" ? `⚠ ${JSON_STRINGS_NOTE}` : "";
  return [
    toolFormat === "json" ? "# TOOLS (JSON FORMAT)" : "# TOOLS",
    `The ${PLANNER_META.id} only plans. It has read-only exploration tools, ${TOOL_REGISTRY.runCommand.id} for inspection only, and ${TOOL_REGISTRY.sendMessage.id} to reach the ${ORCHESTRATOR_META.id}. It has no write, edit, delete, git-commit or conversation-title tools. It can load installed skills with ${TOOL_REGISTRY.readSkill.id}.`,
    how,
    jsonNote,
    LINE_BUDGET_NOTE,
    renderToolDocs(PLANNER_META.id, toolFormat, PLANNER_TOOLS),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
};