import { FileText } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../../types/tool/tool-definition';
import { parseReadFile } from './read-file.parser';

export const readFileTool = {
  id: 'read_file' as const,
  formatAction: ({ params }) => {
    const range =
      params.start_line && params.end_line ? ` (${params.start_line}-${params.end_line})` : "";
    return `read_file: ${params.file_path || "unknown"}${range}`;
  },
  icon: { Icon: FileText, color: '#4fc1ff' },
  mcp: {
    title: 'Read File',
    description:
      'Read a file of the project (path relative to project root), optionally a line range.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string', description: 'Path relative to project root' },
        start_line: { type: 'integer', description: '1-based first line (optional)' },
        end_line: { type: 'integer', description: '1-based last line (optional)' },
      },
      required: ['file_path'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'READ',
  timeout: TOOL_TIMEOUT.default,
  features: { showFileStats: true },
  isFile: true,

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
  loadExecutor: async () =>
    new (await import('./read-file.executor')).ReadFileExecutor(),
  loadRenderer: async () => (await import('./read-file.renderer')).ReadFileRenderer,
} satisfies ToolDefinition;
