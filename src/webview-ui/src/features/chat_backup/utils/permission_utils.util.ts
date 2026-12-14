import { TAG_REGISTRY } from "../constants/chat.constants";
import { TOOL_REGISTRY } from "@/features/chat/tools/tool.registry";

export const MANUAL_APPROVAL_TOOLS: ReadonlySet<string> = new Set([TOOL_REGISTRY.createAgent.id]);

export const requiresManualApproval = (toolType: string): boolean =>
  MANUAL_APPROVAL_TOOLS.has(toolType);

/**
 * Returns the decision for a given tool type.
 * - "allow"  → registered tool, execute immediately
 * - "reject" → unknown / non-tool tag, block execution
 */
export const getPermissionDecision = (toolType: string): "allow" | "reject" => {
  const tagDef = TAG_REGISTRY[toolType];
  return tagDef && tagDef.category === "tool" ? "allow" : "reject";
};