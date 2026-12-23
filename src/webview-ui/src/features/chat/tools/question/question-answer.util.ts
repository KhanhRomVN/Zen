/**
 * ------------------------------------------------------------------
 * Question Answer Utils
 * ------------------------------------------------------------------
 * Chuyển đổi câu trả lời question giữa dạng thẻ <question-answer> và
 * dữ liệu có cấu trúc.
 *
 * Main functions:
 * - parseQuestionAnswerTag()    : Parse thẻ <question-answer> thành map câu trả lời
 * - formatQuestionAnswerPrompt(): Dựng thẻ <question-answer> từ câu trả lời
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { Question, QuestionAnswer } from "../../types/chat/message.types";

// ─── Functions ──────────────────────────────────────────────────────────
export const parseQuestionAnswerTag = (
  content: string,
): Record<string, QuestionAnswer> | null => {
  const regex = /<question-answer>([\s\S]*?)<\/question-answer>/i;
  const match = regex.exec(content);
  if (!match) return null;

  const innerContent = match[1].trim();
  const answers: Record<string, QuestionAnswer> = {};

  // "N. [id] answer"; tin nhắn cũ dạng "N. answer" lấy N làm questionId
  const lines = innerContent.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    const lineMatch = /^(\d+)\.\s*(?:\[([^\]\n]+)\](?:\s+|$))?(.*)$/.exec(trimmed);
    if (!lineMatch) continue;

    const questionId = lineMatch[2] ?? String(parseInt(lineMatch[1], 10));
    const answerText = lineMatch[3].trim();

    // Skip if empty answer (no value provided)
    if (!answerText) {
      continue;
    }

    // Keep answer as string - QuestionBlock will handle type conversion based on question type
    let parsedValue: string | string[] | boolean = answerText;

    // Only convert explicit "true"/"false" literals to boolean
    if (answerText.toLowerCase() === "true") {
      parsedValue = true;
    } else if (answerText.toLowerCase() === "false") {
      parsedValue = false;
    }
    // Note: "Yes" and "No" remain as strings
    // Note: Do NOT split by comma - QuestionBlock will handle multi-choice parsing

    answers[questionId] = {
      questionId,
      value: parsedValue,
    };
  }

  return Object.keys(answers).length > 0 ? answers : null;
};

export const formatQuestionAnswerPrompt = (
  questions: Question[],
  answers: Record<string, QuestionAnswer>,
): string => {
  const formattedAnswers = questions
    .map((question, index) => {
      const answer = answers[question.id];
      const number = `${index + 1}. [${question.id}]`;

      if (!answer || (answer.value !== false && !answer.value)) {
        return `${number} `;
      }

      if (typeof answer.value === "boolean") {
        return `${number} ${answer.value ? "Yes" : "No"}`;
      }

      const value = Array.isArray(answer.value)
        ? answer.value.join(", ")
        : String(answer.value);
      return `${number} ${value}`;
    })
    .join("\n");

  return `<question-answer>\n${formattedAnswers}\n</question-answer>`;
};
