import type { ToolLogic } from "../tool-logic";

const deleteFileLogic: ToolLogic = {
  getFileChange: () => ({ additions: 0, deletions: 0, deleted: true }),
  getCompletedTooltip: () => "✓ File deleted successfully",
};

export default deleteFileLogic;