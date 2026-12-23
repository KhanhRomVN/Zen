import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, readOnly } from '../mcp-schema.helpers';
import { parseFindFiles } from './find-files.parser';

export const findFilesTool = {
  id: TOOL_IDS.FIND_FILES,
  mcp: {
    title: 'Find Files',
    description: 'Find project files by name or glob pattern.',
    inputSchema: {
      type: 'object',
      properties: {
        file_name: str('File name or pattern'),
        folder_path: str('Limit search to this folder (optional)'),
      },
      required: ['file_name'],
    },
    annotations: readOnly,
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
  loadLogic: () => import('./find-files.logic'),
  loadExecutor: async () =>
    new (await import('./find-files.executor')).FindFilesExecutor(),
  loadRenderer: async () => (await import('./find-files.renderer')).FindFilesRenderer,
} satisfies ToolDefinition;
