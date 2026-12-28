/**
 * ------------------------------------------------------------------
 * Role Tools
 * ------------------------------------------------------------------
 * Nguồn sự thật duy nhất: tool nào được dùng theo role và chế độ.
 *
 * Main features:
 * - ROLE_TOOLS         : Tool của từng agent trong multi-agent
 * - SINGLE_AGENT_TOOLS : Tool của chế độ single-agent
 * ------------------------------------------------------------------
 */

import { AGENT_METAS } from "../../agent-metas";
import {
  TOOL_DOCS,
  TOOL_REGISTRY,
  type DocToolName,
} from "./doc-render.util";
import type { AgentType } from "../../../types/agent/agents.types";

const KNOWN_TOOLS = new Set<string>(
  Object.values(TOOL_REGISTRY).map((def) => def.id),
);

const toRoleTools = (id: string, tools?: readonly string[]): DocToolName[] => {
  if (!tools) return TOOL_DOCS.map((doc) => doc[0]) as DocToolName[];
  const unknown = tools.filter((tool) => !KNOWN_TOOLS.has(tool));
  if (unknown.length > 0)
    throw new Error(`Agent ${id} lists unknown tools: ${unknown.join(", ")}`);
  return tools as DocToolName[];
};

export const ROLE_TOOLS: Record<AgentType, DocToolName[]> = Object.fromEntries(
  AGENT_METAS.map((meta) => [meta.id, toRoleTools(meta.id, meta.tools)]),
);

export const SINGLE_AGENT_TOOLS: string[] = TOOL_DOCS.map((doc) => doc[0]);