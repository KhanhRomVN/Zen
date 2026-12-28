/**
 * ------------------------------------------------------------------
 * Question Answer Formatter
 * ------------------------------------------------------------------
 * Dựng prompt trả lời câu hỏi.
 *
 * Main functions:
 * - formatQuestionAnswerPrompt() : Tạo tag question-answer
 * ------------------------------------------------------------------
 */

import type { Question, QuestionAnswer } from "../../types/chat/message.types";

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
