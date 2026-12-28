import { HelpCircle } from 'lucide-react';
import { type ToolDefinition } from '../../types/tool/tool-definition';
import { parseQuestion } from './question.parser';
import type { Question, QuestionType } from '../../types/chat/message.types';

export const questionTool = {
  id: 'question' as const,
  icon: { Icon: HelpCircle, color: '#3794ff' },
  title: 'QUESTION',
  sectionRole: 'interaction',
  keepExpanded: true,
  fromXml: (inner, rawXml) => {
    const { options, title, questions = [] } = parseQuestion(inner);
    if (options.length === 0 && questions.length === 0) return null;
    const optional = /optional=["']true["']/i.test(rawXml.split('>')[0]);
    return {
      type: 'question',
      options,
      title,
      optional,
      ...(questions.length > 0 ? { questions } : {}),
    };
  },
  fromJson: (data) => {
    if (!Array.isArray(data.questions)) return undefined;
    const questions: Question[] = [];
    for (const q of data.questions) {
      if (
        !q ||
        typeof q.id !== 'string' ||
        typeof q.type !== 'string' ||
        typeof q.label !== 'string'
      )
        continue;
      const type = q.type as QuestionType;
      const options: string[] = Array.isArray(q.options)
        ? q.options.filter((o: unknown) => typeof o === 'string')
        : [];
      if ((type === 'single' || type === 'multi') && options.length < 2) continue;
      questions.push({
        id: q.id,
        type,
        label: q.label,
        options: options.length > 0 ? options : undefined,
      });
    }
    return questions.length > 0 ? { type: 'question', options: [], questions } : null;
  },
  isContent: true,
  loadRenderer: async () =>
    (await import('./question.renderer')).QuestionContentRenderer,
  parse: parseQuestion,
} satisfies ToolDefinition;

declare module '../../types/chat/response.types' {
  interface ContentBlockMap {
    question: {
      type: 'question';
      options: string[];
      title?: string;
      optional?: boolean;
      questions?: import('../../types/tool/question.types').Question[];
      selectedOption?: string;
      questionAnswers?: Record<string, any>;
    };
  }
}
