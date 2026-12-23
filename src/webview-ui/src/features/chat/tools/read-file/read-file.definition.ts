import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, readOnly } from '../mcp-schema.helpers';
import { parseReadFile } from './read-file.parser';

export const readFileTool = {
  id: TOOL_IDS.READ_FILE,
  mcp: {
    title: 'Read File',
    description:
      'Read a file of the project (path relative to project root), optionally a line range.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: str('Path relative to project root'),
        start_line: { type: 'integer', description: '1-based first line (optional)' },
        end_line: { type: 'integer', description: '1-based last line (optional)' },
      },
      required: ['file_path'],
    },
    annotations: readOnly,
  },
  title: 'READ',
  timeout: TOOL_TIMEOUT.default,
  features: { showFileStats: true },
  isFile: true,
  fileOperation: 'read' as const,
  isReadOnlyAgent: true,
  doc: {
    description:
      'Read a file. Optional start_line/end_line read only a slice. Always read a file before relying on its content.',
    examples: [
      { params: { file_path: 'path/to/file' }, note: 'whole file' },
      {
        params: { file_path: 'path/to/file', start_line: 1, end_line: 50 },
        note: 'slice of a large file',
      },
    ],

  },
  parse: parseReadFile,
  loadLogic: () => import('./read-file.logic'),
  loadExecutor: async () =>
    new (await import('./read-file.executor')).ReadFileExecutor(),
  loadRenderer: async () => (await import('./read-file.renderer')).ReadFileRenderer,
} satisfies ToolDefinition;
