import { TOOL_IDS } from '../tool-ids';
import { TOOL_TIMEOUT, type ToolDefinition } from '../tool-definition';
import { str, readOnly } from '../mcp-schema.helpers';
import { parseReadSkill } from './read-skill.parser';

export const readSkillTool = {
  id: TOOL_IDS.READ_SKILL,
  mcp: {
    title: 'Read Skill',
    description: 'Read the full instructions of one skill by its id.',
    inputSchema: {
      type: 'object',
      properties: { skill_id: str('Skill id') },
      required: ['skill_id'],
    },
    annotations: readOnly,
  },
  title: 'READ SKILL',
  timeout: TOOL_TIMEOUT.agent,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      "Read the full instructions of one installed skill by its skill_id (see Available Skills). Call it before acting whenever the task matches a skill's description.",
    examples: [{ params: { skill_id: 'skill_id' }, note: 'load one skill' }],
  },
  parse: parseReadSkill,
  loadLogic: () => import('./read-skill.logic'),
  loadExecutor: async () =>
    new (await import('./read-skill.executor')).ReadSkillExecutor(),
  loadRenderer: async () => (await import('./read-skill.renderer')).ReadSkillRenderer,
} satisfies ToolDefinition;
