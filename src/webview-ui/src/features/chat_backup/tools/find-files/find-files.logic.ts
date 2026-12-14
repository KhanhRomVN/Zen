import type { ToolLogic } from "../tool-logic";
import { TOOL_REGISTRY } from "../tool.registry";

const findFilesLogic: ToolLogic = {
  formatAction: ({ params }) => {
    const fileCount = params.file_names?.length || 0;
    return `${TOOL_REGISTRY.findFiles.id}: ${fileCount} file name${fileCount === 1 ? "" : "s"}`;
  },
};

export default findFilesLogic;