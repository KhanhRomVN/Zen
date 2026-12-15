import type { ToolFormat } from "./types";
import { TOOL_REGISTRY } from "./tool-names";
import { callText } from "../../tools/tool-docs";

export type AgentRole = "orchestrator" | "planner" | "executor" | "reviewer" | "tester" | "runner";

const SAMPLE_PARAMS: Record<string, Record<string, unknown>> = {
  [TOOL_REGISTRY.readFile.id]: { file_path: "p" },
  [TOOL_REGISTRY.writeToFile.id]: { file_path: "p", content: "c" },
  [TOOL_REGISTRY.replaceInFile.id]: { file_path: "p", old_content: "o", new_content: "n" },
  [TOOL_REGISTRY.deleteFile.id]: { file_path: "p" },
  [TOOL_REGISTRY.listFiles.id]: { folder_path: "p" },
  [TOOL_REGISTRY.findFiles.id]: { file_name: "f" },
  [TOOL_REGISTRY.grep.id]: { search_term: "s", folder_path: "p" },
  [TOOL_REGISTRY.runCommand.id]: { command: "c" },
  [TOOL_REGISTRY.readSkill.id]: { skill_id: "id" },
  [TOOL_REGISTRY.sendMessage.id]: { agent_id: "orchestrator", message: "m" },
  [TOOL_REGISTRY.conversationTitle.id]: { title: "t" },
  [TOOL_REGISTRY.listAgents.id]: {},
  [TOOL_REGISTRY.createAgent.id]: { agent_id: "a", agent_type: "executor", agent_name: "n" },
  [TOOL_REGISTRY.deleteAgent.id]: { agent_id: "a" },
};

/** Host: send this when a reply from `role` contains no valid tool call. */
export const buildRoleFormatReminder = (
  role: AgentRole,
  tools: readonly string[],
  format: ToolFormat,
): string => {
  const calls = tools.map((tool) => {
    const params: Record<string, string | number> = {
      ...((SAMPLE_PARAMS[tool] ?? {}) as Record<string, string | number>),
    };
    if (role === "orchestrator" && tool === TOOL_REGISTRY.sendMessage.id)
      params.agent_id = "<sub-agent id>";
    return callText(tool, params, format);
  });
  const rule =
    role === "orchestrator"
      ? "Use only these tool calls, plus the markdown and question UI objects."
      : `Every response consists only of tool calls; deliver your final report with ${TOOL_REGISTRY.sendMessage.id}.`;
  return `[format_error] Your last response contained no valid tool call, so nothing was executed. ${rule}\n\n# TOOL CALL FORMAT (${format.toUpperCase()}${format === "json" ? ", one object per json code fence" : ""})\n${calls.join("\n")}`;
};