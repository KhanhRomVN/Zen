import type { ToolLogic } from "../tool-logic";
import { TOOL_REGISTRY } from "../tool.registry";

const readSkillLogic: ToolLogic = {
  formatAction: ({ params }) => `${TOOL_REGISTRY.readSkill.id}: ${params.skill_id || ""}`,
};

export default readSkillLogic;