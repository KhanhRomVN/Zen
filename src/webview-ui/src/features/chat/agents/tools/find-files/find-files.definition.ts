import { FileSearch } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../../types/tool/tool-definition';
import { parseFindFiles } from './find-files.parser';

export const findFilesTool = {
  id: 'find_files' as const,
  formatAction: ({ params }) => {
    const fileCount = params.file_names?.length || 0;
    return `find_files: ${fileCount} file name${fileCount === 1 ? "" : "s"}`;
  },
  icon: { Icon: FileSearch, color: '#ce9178' },
  mcp: {
    title: 'Find Files',
    description: 'Find project files by name or glob pattern.',
    inputSchema: {
      type: 'object',
      properties: {
        file_name: { type: 'string', description: 'File name or pattern' },
        folder_path: { type: 'string', description: 'Limit search to this folder (optional)' },
      },
      required: ['file_name'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'FIND',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      'Find files by name or pattern (one name per call, respects .gitignore); every match shows its line count.',
    examples: [
      { params: { file_name: 'filename.ts' }, note: 'whole workspace' },
      {
        params: { file_name: '*.test.ts', folder_path: 'src/components' },
        note: 'scoped to a folder',
      },
    ],

  },
  parse: parseFindFiles,
  loadExecutor: async () =>
    new (await import('./find-files.executor')).FindFilesExecutor(),
  loadRenderer: async () => (await import('./find-files.renderer')).FindFilesRenderer,
} satisfies ToolDefinition;
