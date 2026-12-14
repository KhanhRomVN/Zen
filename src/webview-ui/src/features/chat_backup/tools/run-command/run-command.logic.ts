import type { ToolLogic } from "../tool-logic";

const runCommandLogic: ToolLogic = {
  formatAction: ({ params }) => `Run: ${params.command || ""}`,
};

export default runCommandLogic;