import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, readOnly } from '../mcp-schema.helpers';
import { parseGrep } from './grep.parser';

export const grepTool = {
  id: TOOL_IDS.GREP,
  mcp: {
    title: 'Grep',
    description: 'Search text (case-insensitive regex) in one file or recursively in a folder.',
    inputSchema: {
      type: 'object',
      properties: {
        search_term: str('Regex pattern'),
        file_path: str('Single file to search (or use folder_path)'),
        folder_path: str('Folder to search recursively (or use file_path)'),
      },
      required: ['search_term'],
    },
    annotations: readOnly,
  },
  title: 'GREP',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      "Case-insensitive JavaScript regex search inside files. Provide file_path OR folder_path. Results include line numbers and each file's line count.",
    examples: [
      {
        params: { search_term: 'import.*ContextMenu', folder_path: 'src' },
        note: 'search a folder',
      },
      {
        params: { search_term: 'export function', file_path: 'path/to/file' },
        note: 'search one file',
      },
    ],

  },
  parse: parseGrep,
  loadLogic: () => import('./grep.logic'),
  loadExecutor: async () => new (await import('./grep.executor')).GrepExecutor(),
  loadRenderer: async () => (await import('./grep.renderer')).GrepRenderer,
} satisfies ToolDefinition;
