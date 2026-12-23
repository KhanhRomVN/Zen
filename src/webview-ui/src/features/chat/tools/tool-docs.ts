/**
 * ------------------------------------------------------------------
 * Tool Docs
 * ------------------------------------------------------------------
 * Helper sinh tài liệu tool cho prompt từ TOOL_REGISTRY.
 *
 * Main features:
 * - tick()     : Bọc text bằng backtick
 * - callText() : Sinh câu gọi tool theo định dạng xml hoặc json
 * - fenceCall() : Bọc câu gọi tool trong code fence
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { MAX_READ_LINES_PER_TURN } from "../prompts/shared/types";
import type { ToolFormat } from '../prompts/shared/tool-format';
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

export const JSON_STRINGS_NOTE =
  "JSON-STRINGS: escape every newline as backslash + n, every double quote as backslash + double quote and every backslash as two backslashes. Never use HTML entities. One object per fenced json block.";

export const LINE_BUDGET_NOTE = `## File Line-Count Metadata & READ-LINE-BUDGET
${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id} and grep results include the exact line count of every file they return. Before batching ${TOOL_REGISTRY.readFile.id} calls, sum those counts and keep the total at or under ${MAX_READ_LINES_PER_TURN} lines per turn; read oversized files as a slice with start_line/end_line. Never guess a line count: call ${TOOL_REGISTRY.listFiles.id}, ${TOOL_REGISTRY.findFiles.id} or grep first.`;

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

/** [tool, description, example params] của các tool agent gọi được. */
export const TOOL_DOCS: [tool: string, description: string, examples: ToolParams[]][] = [
  ...FILE_TOOLS,
  TOOL_REGISTRY.conversationTitle.id,
].map((name) => [
  name,
  getToolDescription(name, 'code'),
  getToolExamples(name, 'code').map((example) => example.params),
]);

const describeTool = (name: string): string =>
  (TOOL_DOCS.find((doc) => doc[0] === name)?.[1] ?? '').replace(/\s+/g, ' ').trim();

/** MCP: tool được cấp qua connector nên chỉ liệt kê tên tool được phép, không kèm format gọi. */
export const buildMcpToolList = (names?: readonly string[]): string => {
  const list = names && names.length > 0 ? names : TOOL_DOCS.map((doc) => doc[0]);
  return `# AVAILABLE TOOLS (MCP)
Only these tools are allowed in this session (${list.length}):
${list
  .map((name) => {
    const desc = describeTool(name);
    return desc ? `- \`${name}\`: ${desc}` : `- \`${name}\``;
  })
  .join('\n')}
Any other tool exposed by the connector must NOT be called.`;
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
