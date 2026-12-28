import { FolderTree } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../../types/tool/tool-definition';
import { parseListFiles } from './list-files.parser';

export const listFilesTool = {
  id: 'list_files' as const,
  formatAction: ({ params }) => {
    const type = params.type ? ` [${params.type}]` : "";
    return `list_files: ${params.folder_path || "unknown"}${type}`;
  },
  keepsStructuredOutput: true,
  icon: { Icon: FolderTree, color: '#c586c0' },
  mcp: {
    title: 'List Files',
    description: 'List files and folders under a project folder (with line counts).',
    inputSchema: {
      type: 'object',
      properties: {
        folder_path: { type: 'string', description: 'Folder relative to project root' },
        depth: {
          anyOf: [{ type: 'integer' }, { type: 'string', enum: ['max'] }],
          description: 'Levels deep, or "max" (optional)',
        },
      },
      required: ['folder_path'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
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
  loadExecutor: async () =>
    new (await import('./list-files.executor')).ListFilesExecutor(),
  loadRenderer: async () => (await import('./list-files.renderer')).ListFilesRenderer,
} satisfies ToolDefinition;
