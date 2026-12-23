import { TOOL_REGISTRY } from "../../../prompts/shared/tool-names";
import { DEFAULT_TOOL_FORMAT } from "../../../prompts/shared/types";
import type { ToolFormat } from "../types";
import { PLANNER_TOOLS, tick } from "./tools-reference";

export const buildPlannerToolValidation = (
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
): string => {
  const valid = PLANNER_TOOLS.map(tick).join(", ");
  const shapeRules =
    toolFormat === "json"
      ? 'Only one legal shape: a tool call (top-level "tool" key with "params"). One object per fenced json block. Zero XML anywhere.'
      : "Tool calls are XML tags only. Never wrap an XML tool call in a json fence.";
  return [
    toolFormat === "json"
      ? "# TOOL VALIDATION & ERROR PREVENTION (JSON FORMAT)"
      : "# TOOL VALIDATION & ERROR PREVENTION",
    `Valid tools for the planner (case-sensitive, lowercase with underscores): ${valid}.`,
    `The planner has NO ${TOOL_REGISTRY.writeToFile.id}, ${TOOL_REGISTRY.replaceInFile.id}, ${TOOL_REGISTRY.deleteFile.id} or ${TOOL_REGISTRY.conversationTitle.id} tools. Never emit them. For git state use ${TOOL_REGISTRY.runCommand.id} with a read-only git command; for anything that must change, put it in the PLAN for the executor.`,
    shapeRules,
    `${TOOL_REGISTRY.sendMessage.id} requires agent_id (always orchestrator) and message, and is the LAST call of a turn.`,
    `## Self-Check Before Sending Response\n- [ ] Every tool name is in the valid list\n- [ ] Every tool has its required parameters\n- [ ] The block syntax matches the tool format exactly\n- [ ] ${TOOL_REGISTRY.runCommand.id} is used for inspection only\n- [ ] ${TOOL_REGISTRY.sendMessage.id} targets orchestrator and comes last`,
  ].join("\n\n");
};