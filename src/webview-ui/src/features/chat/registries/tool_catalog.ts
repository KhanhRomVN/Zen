import {
  TOOL_TIMEOUT,
  type ToolDefinition,
} from "../types/tool/tool-definition";
import type { McpToolDefinition } from "../types/tool/mcp.types";
import { BLOCK_REGISTRY } from "../blocks/block.registry";

import {
  CODE_TOOL_REGISTRY,
} from "../agents/tool.registry";

export * from "../types/tool/tool-definition";

export const TOOL_REGISTRY = {
  ...CODE_TOOL_REGISTRY,
  ...BLOCK_REGISTRY,
};

type ToolRegistry = typeof TOOL_REGISTRY;

export type ToolName = ToolRegistry[keyof ToolRegistry]["id"];
export type DocToolName = Exclude<ToolName, "receive_message">;

export const TOOL_DEFS = Object.values(TOOL_REGISTRY) as ToolDefinition[];

export const MCP_TOOLS: McpToolDefinition[] = TOOL_DEFS.filter(
  (def) => def.mcp,
).map((def) => ({
  name: def.id,
  ...def.mcp!,
}));
const TOOL_DEF_BY_ID = new Map<string, ToolDefinition>(
  TOOL_DEFS.map((def) => [def.id, def]),
);

export const getToolDef = (id: string): ToolDefinition | undefined =>
  TOOL_DEF_BY_ID.get(id);

const toolsWhere = (flag: "isFile" | "isReadOnlyAgent"): DocToolName[] =>
  TOOL_DEFS.filter((def) => def[flag]).map((def) => def.id as DocToolName);

export const FILE_TOOLS: DocToolName[] = toolsWhere("isFile");
export const READ_ONLY_AGENT_TOOLS: DocToolName[] =
  toolsWhere("isReadOnlyAgent");

export const isContentTool = (type: string): boolean =>
  !!getToolDef(type)?.isContent;

export const CONTENT_TOOLS: string[] = TOOL_DEFS.filter(
  (def) => def.isContent,
).map((def) => def.id);

export const isPassiveBlock = (type: string): boolean => {
  const role = getToolDef(type)?.sectionRole;
  return role === "prose" || role === "silent";
};

export const isInteractionBlock = (type: string): boolean =>
  getToolDef(type)?.sectionRole === "interaction";


export const getFileMutationToolNames = (): string[] =>
  TOOL_DEFS.filter((def) => def.isFileMutation).map((def) => def.id);

export const isToolClickable = (type: string): boolean => {
  const def = getToolDef(type);
  return !!def && !def.hidden && !!def.loadExecutor;
};

export const getAllToolTypes = (): string[] =>
  TOOL_DEFS.map((def) => def.id).filter(isToolClickable);

export const shouldShowFileStats = (type: string): boolean =>
  getToolDef(type)?.features?.showFileStats ?? false;

export const getToolTimeout = (type: string): number =>
  getToolDef(type)?.timeout ?? TOOL_TIMEOUT.default;

export const getToolLabel = (type: string): string =>
  getToolDef(type)?.title ?? type.toUpperCase().replace(/_/g, " ");
