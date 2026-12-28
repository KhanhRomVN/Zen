import { BookOpen } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../../types/tool/tool-definition';
import { parseReadSkill } from './read-skill.parser';

export const readSkillTool = {
  id: 'read_skill' as const,
  formatAction: ({ params }) => `read_skill: ${params.skill_id || ""}`,
  xmlValueParam: 'skill_id',
  icon: { Icon: BookOpen, color: '#d7ba7d' },
  mcp: {
    title: 'Read Skill',
    description: 'Read the full instructions of one skill by its id.',
    inputSchema: {
      type: 'object',
      properties: { skill_id: { type: 'string', description: 'Skill id' } },
      required: ['skill_id'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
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
  loadExecutor: async () =>
    new (await import('./read-skill.executor')).ReadSkillExecutor(),
  loadRenderer: async () => (await import('./read-skill.renderer')).ReadSkillRenderer,
} satisfies ToolDefinition;
