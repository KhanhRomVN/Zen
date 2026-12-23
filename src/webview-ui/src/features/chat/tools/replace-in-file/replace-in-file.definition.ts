import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, mutating } from '../mcp-schema.helpers';
import { parseReplaceInFile } from './replace-in-file.parser';

export const replaceInFileTool = {
  id: TOOL_IDS.REPLACE_IN_FILE,
  mcp: {
    title: 'Replace In File',
    description:
      'Replace an exact snippet in a project file. old_content must match byte-for-byte.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: str('Path relative to project root'),
        old_content: str('Exact original snippet'),
        new_content: str('Replacement snippet'),
      },
      required: ['file_path', 'old_content', 'new_content'],
    },
    annotations: mutating,
  },
  title: 'UPDATE',
  timeout: TOOL_TIMEOUT.default,
  features: { validateFuzzyMatch: true },
  isFile: true,
  doc: {
    description:
      'Replace an exact snippet of an existing file. old_content must match byte-for-byte (indentation and spacing included) and be as small as possible.',
    examples: [
      {
        params: {
          file_path: 'path/to/file',
          old_content: 'exact original',
          new_content: 'replacement',
        },
        note: 'edit an existing file',
      },
    ],

  },
  parse: parseReplaceInFile,
  isFileMutation: true,
  fileOperation: 'replace' as const,
  hideUntilApproved: true,
  revertEffect: 'undo',
  loadLogic: () => import('./replace-in-file.logic'),
  loadExecutor: async () =>
    new (await import('./replace-in-file.executor')).ReplaceInFileExecutor(),
  loadRenderer: async () =>
    (await import('./replace-in-file.renderer')).ReplaceInFileRenderer,
} satisfies ToolDefinition;
