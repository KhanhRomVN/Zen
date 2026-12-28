import { FilePlus } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../../types/tool/tool-definition';
import { parseWriteToFile } from './write-to-file.parser';

const countLines = (s: unknown): number =>
  typeof s === "string" && s.length > 0 ? s.split("\n").length : 0;


const WRITE_XML_PATTERN =
  /<write_to_file>\s*<file_path>([^<]+)<\/file_path>\s*<content>([\s\S]*?)<\/content>\s*<\/write_to_file>/g;


export const writeToFileTool = {
  id: 'write_to_file' as const,
  formatAction: (action) =>
    `write_to_file: ${action.params.file_path || "unknown"}`,

  getFileChange: (params) => ({
    additions: countLines(params.content),
    deletions: 0,
    deleted: false,
  }),



  scanXmlFileChanges: (content, changes) => {
    for (const match of content.matchAll(WRITE_XML_PATTERN)) {
      const filePath = match[1];
      if (!filePath) continue;
      if (!changes.has(filePath)) {
        changes.set(filePath, { additions: 0, deletions: 0 });
      }
      changes.get(filePath)!.additions += match[2].split("\n").length;
    }
  },
  icon: { Icon: FilePlus, color: '#4ec9b0' },
  mcp: {
    title: 'Write File',
    description: 'Create or overwrite a project file with the full content.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string', description: 'Path relative to project root' },
        content: { type: 'string', description: 'Full file content' },
      },
      required: ['file_path', 'content'],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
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

  hideUntilApproved: true,
  revertEffect: 'remove',
  loadExecutor: async () =>
    new (await import('./write-to-file.executor')).WriteToFileExecutor(),
  loadRenderer: async () =>
    (await import('./write-to-file.renderer')).WriteToFileRenderer,
} satisfies ToolDefinition;
