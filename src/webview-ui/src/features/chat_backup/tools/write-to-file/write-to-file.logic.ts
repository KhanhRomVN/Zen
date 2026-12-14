import type { ToolLogic } from "../tool-logic";

const countLines = (s: unknown): number =>
  typeof s === "string" && s.length > 0 ? s.split("\n").length : 0;

const SINGLE_LINE_MIN_LENGTH = 100;

const WRITE_XML_PATTERN =
  /<write_to_file>\s*<file_path>([^<]+)<\/file_path>\s*<content>([\s\S]*?)<\/content>\s*<\/write_to_file>/g;

const writeToFileLogic: ToolLogic = {
  isFileMutation: true,

  formatAction: (action) =>
    `write_to_file: ${action.params.file_path || "unknown"}`,

  getFileChange: (params) => ({
    additions: countLines(params.content),
    deletions: 0,
    deleted: false,
  }),

  getCompletedTooltip: ({ lineCount }) =>
    lineCount
      ? `✓ File created (+${lineCount} lines)`
      : "✓ File created successfully",

  needsSingleLineReview: (params) => {
    const content = params.content || "";
    return !content.includes("\n") && content.length > SINGLE_LINE_MIN_LENGTH;
  },

  buildSingleLineRejection: (params) => {
    const filePath = params.file_path || params.path || "unknown";
    return `[write_to_file for '${filePath}'] Result: Error - Nội dung file bị dồn vào 1 dòng duy nhất (${params.content?.length || 0} ký tự). Vui lòng chia lại thành nhiều dòng với ngắt dòng (\\n) thực sự trước khi thực hiện write_to_file.`;
  },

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
};

export default writeToFileLogic;