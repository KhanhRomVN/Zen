import { ORCHESTRATOR_META } from "../../../../agent-metas";
import { PLANNER_META } from "../../planner/meta";
import { DEFAULT_TOOL_FORMAT } from "../../../../shared/tools/tool-format";
import type { ToolFormat } from "../../../../shared/tools/tool-format";
import { fenceQuestion } from "../../../../shared/tools/tool-docs";
import { ROLE_TOOLS } from "../../../../shared/tools/role-tools";
import {
  TOOL_REGISTRY,
  callText as sharedCallText,
  fenceCall as sharedFenceCall,
  renderToolDocs,
  tick,
  type DocToolName,
  type ToolParams,
  JSON_STRINGS_NOTE,
} from "../../../../shared/tools/doc-render.util";

export type OrchestratorToolName = DocToolName;
export type { ToolParams };

export const ORCHESTRATOR_TOOLS: OrchestratorToolName[] = ROLE_TOOLS[ORCHESTRATOR_META.id];


export { tick };

export const callText = (
  name: OrchestratorToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedCallText(name, params, format);

export const fenceCall = (
  name: OrchestratorToolName,
  params: ToolParams,
  format: ToolFormat,
): string => sharedFenceCall(name, params, format);


const uiDocs = (format: ToolFormat): string =>
  format === "json"
    ? "UI objects (not tools): " +
      tick('{"type":"markdown","content":"..."}') +
      " for your reply to the user, and " +
      tick('{"type":"question","questions":[...]}') +
      " to ask the user."
    : "UI tags (not tools): " +
      tick("<markdown>reply to the user</markdown>") +
      " for your reply to the user, and " +
      tick("<question>...</question>") +
      " to ask the user.";

const questionDocs = (format: ToolFormat): string => {
  const confirm = fenceQuestion(
    [
      {
        id: "1",
        type: "confirm",
        label:
          "The change touches 6 files, including shared types. Proceed with all of them?",
      },
    ],
    format,
  );
  const single = fenceQuestion(
    [
      {
        id: "1",
        type: "single",
        label: `Which auth approach should the ${PLANNER_META.id} use?`,
        options: [
          "JWT in an httpOnly cookie (recommended — matches src/auth/session.ts and needs no new dependency)",
          "Server-side sessions (valid, but needs a session store that does not exist yet)",
        ],
      },
    ],
    format,
  );
  return [
    "## question — ask the user",
    "Put every open question in ONE question block. Inner types: single (pick one, at least 2 options), multi (pick several, at least 2 options), text (free answer, no options), confirm (yes/no, no options). Every inner question needs id, type and label.",
    "PRIORITIZE-AND-CONFIRM: form your own recommendation before asking. One clearly best path → a confirm whose label states the proposal and the reason. Real trade-offs → single with the best option FIRST, marked (recommended — reason), and a one-line trade-off on each other option. Never offer an unranked list.",
    "If the user answers only some of the questions, re-ask only the unanswered ones.",
    confirm,
    single,
  ].join("\n\n");
};

export const buildOrchestratorToolsReference = (
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
): string => {
  const how =
    toolFormat === "json"
      ? "Every tool call is one JSON object in its own fenced json block: " +
        tick('{"tool":"<name>","params":{...}}') +
        "."
      : "Every tool call is one XML tag, for example " +
        tick(callText(TOOL_REGISTRY.listAgents.id, {}, "xml")) +
        ".";
  return [
    toolFormat === "json" ? "# TOOLS (JSON FORMAT)" : "# TOOLS",
    `The ${ORCHESTRATOR_META.id} is the coordinating brain of the workflow. It has NO file, command, git or skill tools and cannot read or change the codebase. It sets the conversation title, manages agents, sends messages to them, and asks the user through the question UI.`,
    how,
    toolFormat === "json" ? JSON_STRINGS_NOTE : "",
    renderToolDocs(ORCHESTRATOR_META.id, toolFormat, ORCHESTRATOR_TOOLS),
    uiDocs(toolFormat),
    questionDocs(toolFormat),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
};