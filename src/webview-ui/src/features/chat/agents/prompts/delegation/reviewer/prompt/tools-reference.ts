import { REVIEWER_META } from "../meta";
import { ORCHESTRATOR_META } from "../../../../agent-metas";
import { DEFAULT_TOOL_FORMAT } from "../../../../shared/tools/tool-format";
import type { ToolFormat } from "../../../../shared/tools/tool-format";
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

export type ReviewerToolName = DocToolName;
export type { ToolParams };

export const REVIEWER_TOOLS: ReviewerToolName[] = ROLE_TOOLS[REVIEWER_META.id];

export const HANDOFF_TOOL: ReviewerToolName = TOOL_REGISTRY.sendMessage.id;
export const HANDOFF_AGENT = ORCHESTRATOR_META.id;

export { tick };

export const callText = (
  name: ReviewerToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedCallText(name, params, format);

export const fenceCall = (
  name: ReviewerToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedFenceCall(name, params, format);

export const buildReviewerToolsReference = (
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
    `The ${REVIEWER_META.id} has read-only inspection tools plus ${TOOL_REGISTRY.runCommand.id} (for non-mutating checks only: type check, lint, existing tests, build). It has no write, delete or revert tools. The ${REVIEWER_META.id} can only communicate with the ${ORCHESTRATOR_META.id} via ${TOOL_REGISTRY.sendMessage.id}.`,
    how,
    jsonNote,
    LINE_BUDGET_NOTE,
    renderToolDocs(REVIEWER_META.id, toolFormat, REVIEWER_TOOLS),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
};