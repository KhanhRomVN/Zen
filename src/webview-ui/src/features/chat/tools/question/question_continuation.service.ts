/**
 * ------------------------------------------------------------------
 * Question Continuation Service
 * ------------------------------------------------------------------
 * Đọc câu trả lời question từ request tự gửi và gắn vào assistant message chứa câu hỏi.
 *
 * Main features:
 * - extractQuestionAnswers : Lấy answers từ tag hoặc dòng `[question: ..] Answer: {json}`
 * - attachQuestionAnswers  : Gắn questionAnswers vào assistant message gần nhất có question
 * ------------------------------------------------------------------
 */

import type { ToolFormat } from '@/shared/types/tool-format';
import type { Message } from '../../types/chat/message.types';
import { parseAIResponse } from '../../processing/parsers/response/response.parser';
import { parseQuestionAnswerTag } from './question-answer.util';

const QUESTION_LINE_PREFIX = '[question: ';
const ANSWER_MARKER = '] Answer: ';

// ASSUMED: request tự gửi sau khi trả lời question dùng dạng `[question: ".."] Answer: {json}` nên đọc thêm dạng này để message gắn đúng questionAnswers
const parseInlineAnswerLine = (content: string): Message['questionAnswers'] | null => {
  const line = content
    .split('\n')
    .find((l) => l.startsWith(QUESTION_LINE_PREFIX) && l.includes(ANSWER_MARKER));
  if (!line) return null;
  try {
    const payload = JSON.parse(line.slice(line.indexOf(ANSWER_MARKER) + ANSWER_MARKER.length));
    return payload?.allAnswered && payload.answers && Object.keys(payload.answers).length > 0
      ? payload.answers
      : null;
  } catch {
    return null;
  }
};

export const extractQuestionAnswers = (content: string): Message['questionAnswers'] | null =>
  parseQuestionAnswerTag(content) ?? parseInlineAnswerLine(content);

export const attachQuestionAnswers = (
  messages: Message[],
  content: string,
  toolFormat: ToolFormat,
): Message[] => {
  const answers = extractQuestionAnswers(content);
  if (!answers) return messages;

  for (let i = messages.length - 2; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role !== 'assistant') continue;
    const parsed = parseAIResponse(msg.content, toolFormat);
    if (
      parsed.question &&
      parsed.question.type === 'question' &&
      'questions' in parsed.question &&
      parsed.question.questions &&
      parsed.question.questions.length > 0
    ) {
      messages[i] = { ...msg, questionAnswers: answers };
      break;
    }
  }
  return messages;
};