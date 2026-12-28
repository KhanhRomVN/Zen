import { ORCHESTRATOR_META } from "../../../../agent-metas";
import { EXECUTOR_META } from "../../executor/meta";
import { PLANNER_META } from "../../planner/meta";
import { REVIEWER_META } from "../../reviewer/meta";
import { RUNNER_META } from "../../runner/meta";
import { TOOL_REGISTRY } from "../../../../shared/tools/tool-names";
import { DEFAULT_TOOL_FORMAT } from "../../../../shared/tools/tool-format";
import type { ToolFormat } from "../../../../shared/tools/tool-format";
import { ORCHESTRATOR_TOOLS, tick } from "./tools-reference";

export const buildOrchestratorToolValidation = (
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
): string => {
  const valid = ORCHESTRATOR_TOOLS.map(tick).join(", ");
  const shapeRules =
    toolFormat === "json"
      ? 'Two legal shapes only: a tool call (top-level "tool" key with "params") and a UI object (top-level "type" key: markdown | question). One object per fenced json block. Zero XML anywhere.'
      : "Tool calls are XML tags only; the UI tags are markdown and question. Never wrap an XML tool call in a json fence.";
  const invented =
    toolFormat === "json"
      ? [
          `{"tool":"send_to_agent"}  ❌ → use "${TOOL_REGISTRY.sendMessage.id}"`,
          `{"tool":"assign_agent"}   ❌ → use "${TOOL_REGISTRY.sendMessage.id}"`,
          `{"tool":"spawn_agent"}    ❌ → use "${TOOL_REGISTRY.createAgent.id}"`,
          `{"tool":"remove_agent"}   ❌ → use "${TOOL_REGISTRY.deleteAgent.id}"`,
          `{"tool":"get_agents"}     ❌ → use "${TOOL_REGISTRY.listAgents.id}"`,
          `{"tool":"${TOOL_REGISTRY.readFile.id}"}      ❌ → ${TOOL_REGISTRY.sendMessage.id} to an agent`,
          '{"tool":"markdown"}       ❌ → use {"type":"markdown","content":"..."}',
          '{"tool":"question"}       ❌ → use {"type":"question","questions":[...]}',
        ]
      : [
          `<send_to_agent>  ❌ → use <${TOOL_REGISTRY.sendMessage.id}>`,
          `<assign_agent>   ❌ → use <${TOOL_REGISTRY.sendMessage.id}>`,
          `<spawn_agent>    ❌ → use <${TOOL_REGISTRY.createAgent.id}>`,
          `<remove_agent>   ❌ → use <${TOOL_REGISTRY.deleteAgent.id}>`,
          `<get_agents>     ❌ → use <${TOOL_REGISTRY.listAgents.id}>`,
          `<${TOOL_REGISTRY.readFile.id}>      ❌ → ${TOOL_REGISTRY.sendMessage.id} to an agent`,
        ];
  return [
    toolFormat === "json"
      ? "# TOOL VALIDATION & ERROR PREVENTION (JSON FORMAT)"
      : "# TOOL VALIDATION & ERROR PREVENTION",
    `Valid tools for the ${ORCHESTRATOR_META.id} (case-sensitive, lowercase with underscores): ${valid}.`,
    `The ${ORCHESTRATOR_META.id} has NO ${TOOL_REGISTRY.readFile.id}, ${TOOL_REGISTRY.writeToFile.id}, ${TOOL_REGISTRY.replaceInFile.id}, ${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id}, grep or ${TOOL_REGISTRY.runCommand.id} tools. Never emit them; if you need code, files or command output, ask the right sub-agent through ${TOOL_REGISTRY.sendMessage.id}.`,
    shapeRules,
    `Required parameters: ${TOOL_REGISTRY.sendMessage.id} → agent_id, message. ${TOOL_REGISTRY.createAgent.id} → agent_id (snake_case, unique), agent_type (${EXECUTOR_META.id}|${PLANNER_META.id}|${REVIEWER_META.id}|${RUNNER_META.id}), agent_name. ${TOOL_REGISTRY.deleteAgent.id} → agent_id (a sub-agent id from ${TOOL_REGISTRY.listAgents.id}, never the ${ORCHESTRATOR_META.id}). ${TOOL_REGISTRY.listAgents.id} → none. ${TOOL_REGISTRY.conversationTitle.id} → title. Never pass provider_id, model_id or account_id.`,
    "## Common Invented-Tool Mistakes to AVOID\n```\n" + invented.join("\n") + "\n```",
    `## Self-Check Before Sending Response\n- [ ] Every tool name is in the valid list\n- [ ] Every tool has its required parameters\n- [ ] The block syntax matches the tool format exactly\n- [ ] No file or command tool is used\n- [ ] No ${TOOL_REGISTRY.sendMessage.id} shares a turn with the ${TOOL_REGISTRY.createAgent.id} for its target`,
  ].join("\n\n");
};