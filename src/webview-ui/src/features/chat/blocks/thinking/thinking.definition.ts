import { type ToolDefinition } from '../../types/tool/tool-definition';

export const thinkingTool = {
  id: 'thinking' as const,
  title: 'THINKING',
  hidden: true,
  isContent: true,
  parse: (inner: string) => ({ content: inner }),
} satisfies ToolDefinition;

declare module '../../types/chat/response.types' {
  interface ContentBlockMap {
    thinking: { type: 'thinking'; content: string };
  }
}
