import { DEFAULT_TOOL_FORMAT } from "../../../prompts/shared/types";
import type { ToolFormat } from "../types";
import { TOOL_REGISTRY, callText } from "../../../tools/tool-docs";

export const buildExecutorSkillReference = (
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
): string => {
  const call = callText(TOOL_REGISTRY.readSkill.id, { skill_id: "skill_id" }, toolFormat);
  return `# SKILLS
**${TOOL_REGISTRY.readSkill.id}**: Read the full instructions of one installed skill by its skill_id (see Available Skills at the end of this prompt). Call it before acting whenever the task matches a skill's description, then follow those instructions.
- \`skill_id\`: the skill's id (required)
- Example: \`${call}\``;
};