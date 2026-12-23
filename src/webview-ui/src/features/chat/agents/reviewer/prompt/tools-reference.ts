import { DEFAULT_TOOL_FORMAT } from "../../../prompts/shared/types";
import type { ToolFormat } from "../types";
import {
  READ_ONLY_AGENT_TOOLS,
  TOOL_REGISTRY,
  callText as sharedCallText,
  fenceCall as sharedFenceCall,
  renderToolDocs,
  JSON_STRINGS_NOTE,
  LINE_BUDGET_NOTE,
  tick,
  type DocToolName,
  type ToolParams,
} from "../../../tools/tool-docs";

export type ReviewerToolName = DocToolName;
export type { ToolParams };

export const REVIEWER_TOOLS: ReviewerToolName[] = READ_ONLY_AGENT_TOOLS;

export const HANDOFF_TOOL: ReviewerToolName = TOOL_REGISTRY.sendMessage.id;
export const HANDOFF_AGENT = "orchestrator";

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
    `The reviewer has read-only inspection tools plus ${TOOL_REGISTRY.runCommand.id} (for non-mutating checks only: type check, lint, existing tests, build). It has no write, delete or revert tools. The reviewer can only communicate with the orchestrator via ${TOOL_REGISTRY.sendMessage.id}.`,
    how,
    jsonNote,
    LINE_BUDGET_NOTE,
    renderToolDocs("reviewer", toolFormat, REVIEWER_TOOLS),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
};