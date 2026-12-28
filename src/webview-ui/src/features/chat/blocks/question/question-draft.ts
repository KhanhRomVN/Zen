/**
 * ------------------------------------------------------------------
 * Question Draft
 * ------------------------------------------------------------------
 * Suy trạng thái nháp từ câu trả lời đã lưu.
 *
 * Main functions:
 * - isQuestionFullyAnswered() : Kiểm tra đã trả lời đủ
 * - deriveQuestionDraft()     : Dựng draft cho QuestionBlock
 * ------------------------------------------------------------------
 */

import type { Question, QuestionAnswer } from "../../types/chat/message.types";

export function isQuestionFullyAnswered(
  selectedOption?: string | null,
): boolean {
  if (!selectedOption) return false;
  try {
    const parsed = JSON.parse(selectedOption);
    if (
      parsed &&
      typeof parsed === "object" &&
      "questionId" in parsed &&
      parsed.allAnswered !== true
    ) {
      return false;
    }
  } catch (e) {}
  return true;
}

interface QuestionDraft {
  answers: Record<string, QuestionAnswer>;
  selectedOptions: Record<string, string | string[]>;
  textInputs: Record<string, string>;
  confirmValues: Record<string, boolean>;
  customValues: Record<string, string>;
  multiCustomValues: Record<string, string>;
}

export function deriveQuestionDraft(
  questions: Question[],
  questionAnswers: Record<string, QuestionAnswer>,
  logPrefix: string,
): QuestionDraft | null {
  const answers: Record<string, QuestionAnswer> = {};
  questions.forEach((q) => {
    if (questionAnswers[q.id]) {
      answers[q.id] = questionAnswers[q.id];
    }
  });

  if (Object.keys(answers).length === 0) return null;

  const selectedOptions: Record<string, string | string[]> = {};
  const textInputs: Record<string, string> = {};
  const confirmValues: Record<string, boolean> = {};
  const customValues: Record<string, string> = {};
  const multiCustomValues: Record<string, string> = {};

  questions.forEach((q) => {
    const answer = answers[q.id];
    if (!answer) {
      return;
    }

    if (q.type === "single") {
      const value = answer.value as string;
      selectedOptions[q.id] = value;

      if (typeof value === "string" && value.startsWith("Other:")) {
        customValues[q.id] = value.replace("Other:", "").trim();
      }
    } else if (q.type === "multi") {
      let values: string[];
      if (Array.isArray(answer.value)) {
        values = answer.value as string[];
      } else if (typeof answer.value === "string") {
        values = answer.value
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean);
      } else {
        console.warn(
          `${logPrefix} Unexpected value type for multi question ${q.id}:`,
          answer.value,
        );
        return;
      }

      selectedOptions[q.id] = values;

      const otherValue = values.find((v) => v.startsWith("Other:"));
      if (otherValue) {
        multiCustomValues[q.id] = otherValue.replace("Other:", "").trim();
      }
    } else if (q.type === "text") {
      textInputs[q.id] = answer.value as string;
    } else if (q.type === "confirm") {
      if (answer.value === "Yes" || answer.value === "No") {
        answers[q.id] = { ...answer, value: answer.value === "Yes" };
        confirmValues[q.id] = answer.value === "Yes";
      } else if (typeof answer.value === "boolean") {
        confirmValues[q.id] = answer.value;
      } else {
        customValues[q.id] = answer.value as string;
      }
    }
  });

  return {
    answers,
    selectedOptions,
    textInputs,
    confirmValues,
    customValues,
    multiCustomValues,
  };
}
