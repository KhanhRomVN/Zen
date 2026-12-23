/**
 * ------------------------------------------------------------------
 * Question Renderer
 * ------------------------------------------------------------------
 * Render khối câu hỏi/lựa chọn, hỗ trợ một hoặc nhiều câu hỏi.
 *
 * Main features:
 * - QuestionRenderer : Render khối câu hỏi/lựa chọn, hỗ trợ một hoặc nhiều câu hỏi
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from "react";

// ── Types ──
import { Question, QuestionAnswer } from "@/features/chat/types/chat/message.types";

// ── Components ──
import QuestionBlock from "./QuestionBlock";
import LegacyOptionsQuestion from "./LegacyOptionsQuestion";

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface QuestionRendererProps {
  questions?: Question[];
  options?: string[];
  title?: string;
  selectedOption?: string;
  questionAnswers?: Record<string, QuestionAnswer>;
  disabled?: boolean;
  onAnswer?: (questionId: string, value: string | string[] | boolean) => void;
  onAllAnswered?: (answers: Record<string, QuestionAnswer>) => void;
  onOptionSelect?: (option: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Chọn flow theo dữ liệu: có questions thì dùng QuestionBlock (phân trang),
 * chỉ có options thì dùng LegacyOptionsQuestion (định dạng cũ).
 */
export const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  questions,
  options,
  title,
  selectedOption,
  questionAnswers,
  disabled,
  onAnswer,
  onAllAnswered,
  onOptionSelect,
}) => {
  if (questions && questions.length > 0) {
    return (
      <QuestionBlock
        questions={questions}
        title={title}
        questionAnswers={questionAnswers}
        disabled={disabled}
        onAnswer={onAnswer}
        onAllAnswered={onAllAnswered}
      />
    );
  }

  if (!options || options.length === 0) return null;

  return (
    <LegacyOptionsQuestion
      options={options}
      title={title}
      selectedOption={selectedOption}
      disabled={disabled}
      onOptionSelect={onOptionSelect}
    />
  );
};
