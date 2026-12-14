import type { ToolLogic } from "../tool-logic";

const countLines = (s: unknown): number =>
  typeof s === "string" && s.length > 0 ? s.split("\n").length : 0;

const REPLACE_XML_PATTERN =
  /<str_replace>\s*<file_path>([^<]+)<\/file_path>\s*<old_str>([\s\S]*?)<\/old_str>\s*<new_str>([\s\S]*?)<\/new_str>\s*<\/str_replace>/g;

const replaceInFileLogic: ToolLogic = {
  isFileMutation: true,

  formatAction: (action) =>
    `replace_in_file: ${action.params.file_path || "unknown"}`,

  getFileChange: (params) => ({
    additions: countLines(params.new_content),
    deletions: countLines(params.old_content),
    deleted: false,
  }),

  getCompletedTooltip: ({ diffStats }) =>
    diffStats
      ? `✓ File updated (+${diffStats.added} -${diffStats.removed} lines)`
      : "✓ File updated successfully",

  scanXmlFileChanges: (content, changes) => {
    for (const match of content.matchAll(REPLACE_XML_PATTERN)) {
      const filePath = match[1];
      if (!filePath) continue;
      if (!changes.has(filePath)) {
        changes.set(filePath, { additions: 0, deletions: 0 });
      }
      const stats = changes.get(filePath)!;
      stats.deletions += match[2].split("\n").length;
      stats.additions += match[3].split("\n").length;
    }
  },
};

export default replaceInFileLogic;