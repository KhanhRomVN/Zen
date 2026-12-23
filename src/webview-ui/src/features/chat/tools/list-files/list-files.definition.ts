import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, readOnly } from '../mcp-schema.helpers';
import { parseListFiles } from './list-files.parser';

export const listFilesTool = {
  id: TOOL_IDS.LIST_FILES,
  mcp: {
    title: 'List Files',
    description: 'List files and folders under a project folder (with line counts).',
    inputSchema: {
      type: 'object',
      properties: {
        folder_path: str('Folder relative to project root'),
        depth: {
          anyOf: [{ type: 'integer' }, { type: 'string', enum: ['max'] }],
          description: 'Levels deep, or "max" (optional)',
        },
      },
      required: ['folder_path'],
    },
    annotations: readOnly,
  },
  title: 'LIST',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      'List files and folders under a path (respects .gitignore); every file shows its exact line count. Omit depth for one level, or pass a number or max.',
    examples: [
      { params: { folder_path: 'path/to/folder' }, note: 'shallow listing' },
      {
        params: { folder_path: 'path/to/folder', depth: 'max' },
        note: 'full subtree',
      },
    ],
  },
  parse: parseListFiles,
  loadLogic: () => import('./list-files.logic'),
  loadExecutor: async () =>
    new (await import('./list-files.executor')).ListFilesExecutor(),
  loadRenderer: async () => (await import('./list-files.renderer')).ListFilesRenderer,
} satisfies ToolDefinition;
