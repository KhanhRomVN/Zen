import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, mutating } from '../mcp-schema.helpers';
import { parseWriteToFile } from './write-to-file.parser';

export const writeToFileTool = {
  id: TOOL_IDS.WRITE_TO_FILE,
  mcp: {
    title: 'Write File',
    description: 'Create or overwrite a project file with the full content.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: str('Path relative to project root'),
        content: str('Full file content'),
      },
      required: ['file_path', 'content'],
    },
    annotations: mutating,
  },
  title: 'WRITE',
  timeout: TOOL_TIMEOUT.default,
  features: { showFileStats: true },
  isFile: true,
  doc: {
    description:
      'Create a NEW file with its full content. Never use it to modify an existing file.',
    examples: [
      {
        params: { file_path: 'path/to/file', content: 'full file content' },
        note: 'create a new file',
      },
    ],

  },
  parse: parseWriteToFile,
  isFileMutation: true,
  fileOperation: 'write' as const,
  hideUntilApproved: true,
  revertEffect: 'remove',
  loadLogic: () => import('./write-to-file.logic'),
  loadExecutor: async () =>
    new (await import('./write-to-file.executor')).WriteToFileExecutor(),
  loadRenderer: async () =>
    (await import('./write-to-file.renderer')).WriteToFileRenderer,
} satisfies ToolDefinition;
