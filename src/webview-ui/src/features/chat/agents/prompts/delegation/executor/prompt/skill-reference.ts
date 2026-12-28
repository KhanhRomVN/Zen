import { DEFAULT_TOOL_FORMAT } from "../../../../shared/tools/tool-format";
import type { ToolFormat } from "../../../../shared/tools/tool-format";
import { TOOL_REGISTRY, callText } from "../../../../shared/tools/doc-render.util";

export const buildExecutorSkillReference = (
  toolFormat: ToolFormat = DEFAULT_TOOL_FORMAT,
): string => {
  const call = callText(TOOL_REGISTRY.readSkill.id, { skill_id: "skill_id" }, toolFormat);
  return `# SKILLS
**${TOOL_REGISTRY.readSkill.id}**: Read the full instructions of one installed skill by its skill_id (see Available Skills at the end of this prompt). Call it before acting whenever the task matches a skill's description, then follow those instructions.
- \`skill_id\`: the skill's id (required)
- Example: \`${call}\``;
};