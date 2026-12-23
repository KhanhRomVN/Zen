import { TOOL_IDS } from '../tool-ids';
import { type ToolDefinition } from '../tool-definition';

export const conversationTitleTool = {
  id: TOOL_IDS.CONVERSATION_TITLE,
  title: 'TITLE',
  hidden: true,
  doc: {
    description:
      "Set or refresh the conversation title (short, specific, in the user's language). Call it on the first response and whenever the task changes.",
    examples: [{ params: { title: 'Fix login bug' }, note: 'set the title' }],
  },

} satisfies ToolDefinition;
