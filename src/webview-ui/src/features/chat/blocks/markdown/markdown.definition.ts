import { type ToolDefinition } from '../../types/tool/tool-definition';
import { parseMarkdown } from './markdown.parser';

export const markdownTool = {
  id: 'markdown' as const,
  title: 'MARKDOWN',
  sectionRole: 'prose',
  keepExpanded: true,
  fromJson: (data) => {
    if (typeof data.content !== 'string') return undefined;
    const content = data.content.trim();
    return content ? { type: 'markdown', content } : null;
  },
  isContent: true,
  loadRenderer: async () =>
    (await import('./markdown.renderer')).MarkdownContentRenderer,
  parse: (inner: string) => ({ content: parseMarkdown(inner) }),
} satisfies ToolDefinition;

declare module '../../types/chat/response.types' {
  interface ContentBlockMap {
    markdown: { type: 'markdown'; content: string };
  }
}
