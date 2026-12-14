import type { ToolLogic } from "../tool-logic";

const grepLogic: ToolLogic = {
  getCompletedTooltip: ({ matchCount, fileCount }) =>
    matchCount !== undefined && fileCount !== undefined
      ? `✓ Found ${matchCount} ${matchCount === 1 ? "match" : "matches"} in ${fileCount} ${fileCount === 1 ? "file" : "files"}`
      : "✓ Search completed",
};

export default grepLogic;