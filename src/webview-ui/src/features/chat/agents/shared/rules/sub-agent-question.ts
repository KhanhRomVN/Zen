import { ORCHESTRATOR_META } from "../../agent-metas";
import { fenceQuestion } from "../tools/tool-docs";
import type { ToolFormat } from "../tools/tool-format";

export const buildSubAgentQuestionRule = (format: ToolFormat): string =>
  `## Question UI (sub-agents)
This overrides every rule saying there is no question UI, that you never address the user, or that only tool calls are allowed. When only the user can decide, you may ask them directly with ONE question block and no tool call in that turn, then stop and wait for the answer. Prose and markdown are still not allowed. After the answer, continue the task and report to the ${ORCHESTRATOR_META.id} as usual. Ask the ${ORCHESTRATOR_META.id} instead for anything it can answer. Approval for very long-running commands still follows LONG-COMMAND-CONFIRM.
${fenceQuestion([{ id: "1", type: "confirm", label: "Proceed?" }], format)}`;