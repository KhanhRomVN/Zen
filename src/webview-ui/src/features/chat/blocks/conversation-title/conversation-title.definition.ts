import { parseConversationTitle } from './conversation-title.parser';
import { type ToolDefinition } from '../../types/tool/tool-definition';

export const conversationTitleTool = {
  id: 'conversation_title' as const,
  xmlValueParam: 'title',
  title: 'TITLE',
  sectionRole: 'silent',
  hidden: true,
  fromJson: (data) =>
    typeof data.title === 'string' && data.title
      ? { type: 'conversation_title', content: data.title }
      : undefined,
  fromXml: (inner) => {
    const { title } = parseConversationTitle(inner);
    return title?.trim() ? { type: 'conversation_title', content: title } : null;
  },
  doc: {
    description:
      "Set or refresh the conversation title (short, specific, in the user's language). Call it on the first response and whenever the task changes.",
    examples: [{ params: { title: 'Fix login bug' }, note: 'set the title' }],
  },
  loadExecutor: async () =>
    new (await import('./conversation-title.executor')).ConversationTitleExecutor(),
} satisfies ToolDefinition;

declare module '../../types/chat/response.types' {
  interface ContentBlockMap {
    conversation_title: { type: 'conversation_title'; content: string };
  }
}
