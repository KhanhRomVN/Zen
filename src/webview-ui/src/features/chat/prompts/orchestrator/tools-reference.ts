import { DEFAULT_TOOL_FORMAT } from "../shared/types";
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

export type OrchestratorToolName = DocToolName;
export type { ToolParams };

export const ORCHESTRATOR_TOOLS: OrchestratorToolName[] = [
  TOOL_REGISTRY.conversationTitle.id,
  TOOL_REGISTRY.listAgents.id,
  TOOL_REGISTRY.createAgent.id,
  TOOL_REGISTRY.deleteAgent.id,
  TOOL_REGISTRY.sendMessage.id,
];

export const SUB_AGENT_IDS = ["planner", "executor", "reviewer", "tester", "runner"] as const;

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

export const fenceMarkdown = (content: string, format: ToolFormat): string =>
  format === "json"
    ? "```json\n" + JSON.stringify({ type: "markdown", content }) + "\n```"
    : "```xml\n<markdown>" + content + "</markdown>\n```";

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

const jsonNote =
  "JSON-STRINGS: escape every newline as backslash + n, every double quote as backslash + double quote and every backslash as two backslashes. Never use HTML entities. One object per fenced json block.";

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
        label: "Which auth approach should the planner use?",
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
    "The orchestrator is the coordinating brain of the workflow. It has NO file, command, git or skill tools and cannot read or change the codebase. It sets the conversation title, manages agents, sends messages to them, and asks the user through the question UI.",
    how,
    toolFormat === "json" ? jsonNote : "",
    renderToolDocs("orchestrator", toolFormat, ORCHESTRATOR_TOOLS),
    uiDocs(toolFormat),
    questionDocs(toolFormat),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
};