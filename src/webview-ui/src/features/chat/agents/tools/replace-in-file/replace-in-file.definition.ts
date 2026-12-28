import { Pencil } from "lucide-react";
import {
  TOOL_TIMEOUT,
  type ToolDefinition,
} from "../../../types/tool/tool-definition";
import { parseReplaceInFile } from "./replace-in-file.parser";

const countLines = (s: unknown): number =>
  typeof s === "string" && s.length > 0 ? s.split("\n").length : 0;

export const replaceInFileTool = {
  id: "replace_in_file" as const,
  formatAction: (action) =>
    `replace_in_file: ${action.params.file_path || "unknown"}`,

  getFileChange: (params) => ({
    additions: countLines(params.new_content),
    deletions: countLines(params.old_content),
    deleted: false,
  }),
  icon: { Icon: Pencil, color: "#dcdcaa" },
  mcp: {
    title: "Replace In File",
    description:
      "Replace an exact snippet in a project file. old_content must match byte-for-byte.",
    inputSchema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "Path relative to project root",
        },
        old_content: { type: "string", description: "Exact original snippet" },
        new_content: { type: "string", description: "Replacement snippet" },
      },
      required: ["file_path", "old_content", "new_content"],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
  title: "UPDATE",
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  doc: {
    description:
      "Replace an exact snippet of an existing file. old_content must match byte-for-byte (indentation and spacing included) and be as small as possible.",
    examples: [
      {
        params: {
          file_path: "path/to/file",
          old_content: "exact original",
          new_content: "replacement",
        },
        note: "edit an existing file",
      },
    ],
  },
  parse: parseReplaceInFile,
  isFileMutation: true,
  hideUntilApproved: true,
  revertEffect: "undo",
  loadExecutor: async () =>
    new (
      await import('./replace-in-file.executor')
    ).ReplaceInFileExecutor(),
  loadRenderer: async () =>
    (await import("./replace-in-file.renderer")).ReplaceInFileRenderer,
} satisfies ToolDefinition;
