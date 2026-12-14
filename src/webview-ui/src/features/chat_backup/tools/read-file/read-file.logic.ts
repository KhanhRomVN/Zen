import type { ToolLogic } from "../tool-logic";
import { TOOL_REGISTRY } from "../tool.registry";

const readFileLogic: ToolLogic = {
  formatAction: ({ params }) => {
    const range =
      params.start_line && params.end_line ? ` (${params.start_line}-${params.end_line})` : "";
    return `${TOOL_REGISTRY.readFile.id}: ${params.file_path || "unknown"}${range}`;
  },

  getCompletedTooltip: ({ lineRange }) =>
    lineRange ? `✓ Read lines ${lineRange}` : "✓ File read successfully",
};

export default readFileLogic;