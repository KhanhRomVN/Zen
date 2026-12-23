import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, destructive } from '../mcp-schema.helpers';
import { parseDeleteFile } from './delete-file.parser';

export const deleteFileTool = {
  id: TOOL_IDS.DELETE_FILE,
  mcp: {
    title: 'Delete File',
    description: 'Delete a project file.',
    inputSchema: {
      type: 'object',
      properties: { file_path: str('Path relative to project root') },
      required: ['file_path'],
    },
    annotations: destructive,
  },
  title: 'DELETE',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  fileOperation: 'delete' as const,
  doc: {
    description: 'Delete a file.',
    examples: [{ params: { file_path: 'path/to/file' }, note: 'delete one file' }],
  },
  parse: parseDeleteFile,
  isFileMutation: true,
  revertEffect: 'restore',
  loadLogic: () => import('./delete-file.logic'),
  loadExecutor: async () =>
    new (await import('./delete-file.executor')).DeleteFileExecutor(),
  loadRenderer: async () =>
    (await import('./delete-file.renderer')).DeleteFileRenderer,
} satisfies ToolDefinition;
