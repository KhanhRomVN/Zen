import type { ToolFormat } from '../prompts/code/tool-format';
import {
  TOOL_REGISTRY,
  getToolDef,
  FILE_TOOLS,
  READ_ONLY_AGENT_TOOLS,
  type DocToolName,
  type ToolRole,
  type ToolDoc,
  type ToolExample,
  type ToolParams,
} from './tool.registry';

export { TOOL_REGISTRY, FILE_TOOLS, READ_ONLY_AGENT_TOOLS };
export type { DocToolName, ToolRole, ToolDoc, ToolExample, ToolParams };

export const tick = (text: string): string => '`' + text + '`';

export const callText = (name: string, params: ToolParams, format: ToolFormat): string => {
  if (format === 'json') return JSON.stringify({ tool: name, params });
  if (name === TOOL_REGISTRY.readSkill.id) return `<read_skill>${params.skill_id}</read_skill>`;
  if (name === TOOL_REGISTRY.conversationTitle.id)
    return `<conversation_title>${params.title}</conversation_title>`;
  if (Object.keys(params).length === 0) return `<${name} />`;
  const inner = Object.entries(params)
    .map(([key, value]) => `<${key}>${value}</${key}>`)
    .join('');
  return `<${name}>${inner}</${name}>`;
};

export const fenceCall = (name: string, params: ToolParams, format: ToolFormat): string =>
  '```' + format + '\n' + callText(name, params, format) + '\n```';

export const getToolDescription = (name: DocToolName, role: ToolRole): string => {
  const doc = getToolDef(name)?.doc;
  return doc?.roleDescriptions?.[role] ?? doc?.description ?? '';
};

export const getToolExamples = (name: DocToolName, role: ToolRole): ToolExample[] => {
  const doc = getToolDef(name)?.doc;
  return doc?.roleExamples?.[role] ?? doc?.examples ?? [];
};

export const renderToolDocs = (
  role: ToolRole,
  format: ToolFormat,
  tools: readonly DocToolName[],
): string =>
  tools
    .map((tool) => {
      const examples = getToolExamples(tool, role)
        .map((ex) => `  - ${tick(callText(tool, ex.params, format))} — ${ex.note}`)
        .join('\n');
      return `**${tool}**: ${getToolDescription(tool, role)}\n${examples}`;
    })
    .join('\n');
