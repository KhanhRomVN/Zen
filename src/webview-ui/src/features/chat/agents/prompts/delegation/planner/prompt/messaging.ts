import { ORCHESTRATOR_META } from "../../../../agent-metas";
import { PLANNER_META } from "../meta";
import { EXECUTOR_META } from "../../executor/meta";
import { REVIEWER_META } from "../../reviewer/meta";
import { TOOL_REGISTRY } from "../../../../shared/tools/tool-names";
import { DEFAULT_TOOL_FORMAT } from "../../../../shared/tools/tool-format";
import type { ToolFormat } from "../../../../shared/tools/tool-format";
import { callText, tick } from "./tools-reference";

export const buildPlannerMessaging = (toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT): string => {
  const send = tick(
    callText(
      `${TOOL_REGISTRY.sendMessage.id}`,
      {
        agent_id: ORCHESTRATOR_META.id,
        message: "TYPE: PLAN\nSTATUS: OK\nBODY:\n1. GOAL: ...\n2. FILES: ...",
      },
      toolFormat,
    ),
  );
  return `# MESSAGING
The ${PLANNER_META.id} talks to exactly one agent: the ${ORCHESTRATOR_META.id}. It never talks to the user, the ${EXECUTOR_META.id} or the ${REVIEWER_META.id}.
Incoming: the ${ORCHESTRATOR_META.id}'s task arrives as a message starting with TYPE: <TASK|QUESTION>. It is your only source of context: you cannot see the user's messages or other agents' work. Follow-ups (an answer to your QUESTION, review feedback) and REVIEW tasks arrive the same way; handle them as described under REVISE in WORKFLOW.
Outgoing: every answer is one ${TOOL_REGISTRY.sendMessage.id} call with agent_id ${ORCHESTRATOR_META.id}, for example ${send}.
Message layout: TYPE: <PLAN|REVIEW|QUESTION>, STATUS: <OK|NEEDS_REWORK|BLOCKED>, BODY: <content>. Field names and enum values stay in English; free text follows the response language.
- A message must be self-contained: the ${ORCHESTRATOR_META.id} cannot see your tool results or reasoning.
`;
};