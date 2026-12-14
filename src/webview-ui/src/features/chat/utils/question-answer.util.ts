import type { QuestionAnswer } from "../types/message.types";

export const parseQuestionAnswerTag = (
  content: string,
): Record<string, QuestionAnswer> | null => {
  const regex = /<question-answer>([\s\S]*?)<\/question-answer>/i;
  const match = regex.exec(content);
  if (!match) return null;

  const innerContent = match[1].trim();
  const answers: Record<string, QuestionAnswer> = {};

  // Parse each line: "N. answer" (without questionId)
  const lines = innerContent.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    // Match pattern: "N. answer" or "N. " (empty answer)
    const lineMatch = /^(\d+)\.\s*(.*)$/i.exec(trimmed);
    if (!lineMatch) continue;

    const lineNumber = parseInt(lineMatch[1], 10);
    const answerText = lineMatch[2].trim();

    // Use line number as questionId (matching question.id format: "1", "2", "3", etc.)
    const questionId = String(lineNumber);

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
  questions: any[],
  answers: Record<string, any>,
): string => {
  const formattedAnswers = questions
    .map((question: any, index: number) => {
      const answer = answers[question.id];
      const number = index + 1;

      if (!answer || (answer.value !== false && !answer.value)) {
        return `${number}. `;
      }

      if (typeof answer.value === "boolean") {
        return `${number}. ${answer.value ? "Yes" : "No"}`;
      }

      const value = Array.isArray(answer.value)
        ? answer.value.join(", ")
        : String(answer.value);
      return `${number}. ${value}`;
    })
    .join("\n");

  return `<question-answer>\n${formattedAnswers}\n</question-answer>`;
};
