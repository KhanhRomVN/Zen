import { pickParam, readJsonParams } from "../shared/agent-tool-parser.util";
import { TOOL_REGISTRY } from "@/features/chat/tools/tool.registry";

export function parseReceiveMessage(raw: string): Record<string, any> {
  const json = readJsonParams(raw, TOOL_REGISTRY.receiveMessage.id);
  const from = pickParam(raw, json, "from");
  const body = pickParam(raw, json, "body");

  if (!from || !body) {
    return { _validationError: "Missing required fields: from, body" };
  }
  return { from, body };
}