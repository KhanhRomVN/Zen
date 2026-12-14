import { pickParam, readJsonParams } from "../shared/agent-tool-parser.util";
import { TOOL_REGISTRY } from "../tool.registry";

export function parseDeleteAgent(raw: string): Record<string, any> {
  const agent_id = pickParam(raw, readJsonParams(raw, TOOL_REGISTRY.deleteAgent.id), "agent_id");
  if (!agent_id) return { _validationError: "Missing required field: agent_id" };
  return { agent_id };
}