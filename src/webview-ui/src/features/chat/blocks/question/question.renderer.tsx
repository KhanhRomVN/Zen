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
import { Question, QuestionAnswer } from "../../types/chat/message.types";

// ── Components ──
import QuestionBlock from "./QuestionBlock";
import LegacyOptionsQuestion from "./LegacyOptionsQuestion";

import type { ContentRendererProps } from '../../types/tool/renderer.types';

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
const QuestionRenderer: React.FC<QuestionRendererProps> = ({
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

export const QuestionContentRenderer: React.FC<ContentRendererProps> = ({
  group,
  messageId,
  isLastMessage,
  nextUserMessage,
  isGenerating,
  onSelectOption,
  onSendMessage,
}) => {
  if (group.type !== 'question') return null;
  const hasQuestions = !!group.questions && group.questions.length > 0;
  const isAnswered = hasQuestions
    ? (group.questions ?? []).every((q) => group.questionAnswers?.[q.id] !== undefined)
    : !!group.selectedOption;
  if (!isAnswered && (!isLastMessage || !!nextUserMessage)) return null;

  return (
    <QuestionRenderer
      questions={hasQuestions ? group.questions : undefined}
      options={!hasQuestions ? group.options : undefined}
      title={group.title}
      selectedOption={group.selectedOption}
      questionAnswers={group.questionAnswers}
      disabled={!!nextUserMessage || isGenerating}
      onAnswer={(questionId, value) => {
        if (!hasQuestions) return;
        onSelectOption?.(messageId, JSON.stringify({ questionId, value }));
      }}
      onAllAnswered={(answers) => {
        if (!hasQuestions) return;
        onSelectOption?.(
          messageId,
          JSON.stringify({ allAnswered: true, answers, questions: group.questions || [] }),
        );
      }}
      onOptionSelect={(option) => {
        if (hasQuestions) return;
        onSelectOption?.(messageId, option);
        onSendMessage?.(
          `[question: "${group.title || 'Question'}"] Answer: ${option}`,
          undefined,
          undefined,
          undefined,
          true,
        );
      }}
    />
  );
};