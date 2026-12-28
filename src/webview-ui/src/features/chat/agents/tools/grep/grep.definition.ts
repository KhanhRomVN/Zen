import { Search } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../../types/tool/tool-definition';
import { parseGrep } from './grep.parser';

export const grepTool = {
  id: 'grep' as const,
  icon: { Icon: Search, color: '#569cd6' },
  mcp: {
    title: 'Grep',
    description: 'Search text (case-insensitive regex) in one file or recursively in a folder.',
    inputSchema: {
      type: 'object',
      properties: {
        search_term: { type: 'string', description: 'Regex pattern' },
        file_path: { type: 'string', description: 'Single file to search (or use folder_path)' },
        folder_path: { type: 'string', description: 'Folder to search recursively (or use file_path)' },
      },
      required: ['search_term'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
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
  loadExecutor: async () => new (await import('./grep.executor')).GrepExecutor(),
  loadRenderer: async () => (await import('./grep.renderer')).GrepRenderer,
} satisfies ToolDefinition;
