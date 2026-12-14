import type { ToolLogic } from "../tool-logic";
import { TOOL_REGISTRY } from "../tool.registry";

const listFilesLogic: ToolLogic = {
  formatAction: ({ params }) => {
    const type = params.type ? ` [${params.type}]` : "";
    return `${TOOL_REGISTRY.listFiles.id}: ${params.folder_path || "unknown"}${type}`;
  },

  getCompletedTooltip: ({ fileCount }) =>
    fileCount
      ? `✓ Listed ${fileCount} ${fileCount === 1 ? "item" : "items"}`
      : "✓ Directory listed successfully",
};

export default listFilesLogic;