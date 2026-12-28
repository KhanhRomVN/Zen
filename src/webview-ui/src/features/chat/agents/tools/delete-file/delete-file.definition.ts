import { Trash2 } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../../types/tool/tool-definition';
import { parseDeleteFile } from './delete-file.parser';

export const deleteFileTool = {
  id: 'delete_file' as const,
  getFileChange: () => ({ additions: 0, deletions: 0, deleted: true }),
  icon: { Icon: Trash2, color: '#f14c4c' },
  mcp: {
    title: 'Delete File',
    description: 'Delete a project file.',
    inputSchema: {
      type: 'object',
      properties: { file_path: { type: 'string', description: 'Path relative to project root' } },
      required: ['file_path'],
    },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  title: 'DELETE',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,

  doc: {
    description: 'Delete a file.',
    examples: [{ params: { file_path: 'path/to/file' }, note: 'delete one file' }],
  },
  parse: parseDeleteFile,
  isFileMutation: true,
  revertEffect: 'restore',
  loadExecutor: async () =>
    new (await import('./delete-file.executor')).DeleteFileExecutor(),
  loadRenderer: async () =>
    (await import('./delete-file.renderer')).DeleteFileRenderer,
} satisfies ToolDefinition;
