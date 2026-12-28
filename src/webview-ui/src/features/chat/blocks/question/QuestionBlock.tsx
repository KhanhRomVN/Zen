/**
 * ------------------------------------------------------------------
 * Question Block
 * ------------------------------------------------------------------
 * Khối câu hỏi gồm nhiều câu hỏi (phân trang), chỉ lo phần presentation.
 * State draft/navigation nằm ở hooks/tools/useQuestionDraft.ts.
 * Định dạng option cũ nằm ở LegacyOptionsQuestion.tsx.
 *
 * Main features:
 * - QuestionBlock : Component khối câu hỏi
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React, { useEffect, useRef } from "react";
import { Question, QuestionAnswer } from "../../types/chat/message.types";
import QuestionSummary from "./QuestionSummary";
import { ToolCallItem } from "../../components/chatbody/toolcallitem/ToolCallItem";
import { useQuestionDraft } from "../../hooks/tools/useQuestionDraft";
import QuestionContent from "./QuestionContent";
import QuestionFooter from "./QuestionFooter";
import QuestionNavIcons from "./QuestionNavIcons";
import "./question-block.styles";
interface QuestionAnswerBlockProps {
  questions?: Question[];
  onAnswer?: (questionId: string, value: string | string[] | boolean) => void;
  onAllAnswered?: (answers: Record<string, QuestionAnswer>) => void;
  disabled?: boolean;
  title?: string;

  questionAnswers?: Record<string, QuestionAnswer>;
}

const EMPTY_QUESTIONS: Question[] = [];

const QuestionAnswerBlock: React.FC<QuestionAnswerBlockProps> = ({
  questions: questionsProp,
  onAnswer: onAnswerProp,
  onAllAnswered: onAllAnsweredProp,
  disabled = false,
  title,
  questionAnswers: questionAnswersProp,
}) => {
  const questions =
    questionsProp && questionsProp.length > 0 ? questionsProp : EMPTY_QUESTIONS;

  const draft = useQuestionDraft({
    questions,
    questionAnswers: questionAnswersProp,
    disabled,
    onAnswer: onAnswerProp,
    onAllAnswered: onAllAnsweredProp,
  });
  const {
    currentIndex,
    currentQuestion,
    totalQuestions,
    isLastQuestion,
    isAllAnswered,
    isSummaryMode,
    answers,
    selectedOptions,
    textInputs,
    confirmValues,
    customValues,
    multiCustomValues,
  } = draft;

  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    Object.values(textareaRefs.current).forEach((el) => {
      if (!el) return;
      el.style.height = "auto";
      const maxHeight = 240;
      el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
      el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    });
  }, [customValues, multiCustomValues, textInputs]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (currentQuestion?.type === "text") {
        draft.handleTextSubmit();
      }
    }
  };

  if (!currentQuestion) {
    return null;
  }

  if (isSummaryMode) {
    return (
      <ToolCallItem toolType="question" name="Question" tone="success">
        <QuestionSummary
          questions={questions}
          answers={answers}
          title={title}
        />
      </ToolCallItem>
    );
  }

  const body = (
    <div className="tr-flat" style={{ marginTop: "8px" }}>
      <div
        style={{
          fontSize: "14px",
          fontWeight: 500,
          color: "var(--vscode-foreground)",
          padding: "4px 0 8px 0",
          display: "flex",
          alignItems: "baseline",
          gap: "8px",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minWidth: "22px",
            height: "22px",
            padding: "0 6px",
            fontSize: "11px",
            fontWeight: 600,
            color: "var(--vscode-descriptionForeground)",
            backgroundColor:
              "color-mix(in srgb, var(--vscode-descriptionForeground) 15%, transparent)",
            borderRadius: "4px",
          }}
        >
          {currentIndex + 1}
        </span>
        <span style={{ flex: 1 }}>{currentQuestion.label}</span>
      </div>

      <div style={{ padding: "2px 0" }}>
        <QuestionContent
          draft={draft}
          currentQuestion={currentQuestion}
          disabled={disabled}
          textareaRefs={textareaRefs}
          onKeyDown={handleKeyDown}
        />
      </div>

      <QuestionFooter
        draft={draft}
        currentIndex={currentIndex}
        totalQuestions={totalQuestions}
        isLastQuestion={isLastQuestion}
        disabled={disabled}
      />
    </div>
  );

  if (!isAllAnswered) return body;

  return (
    <ToolCallItem
      toolType="question"
      name="Question"
      tone="success"
      trailing={
        totalQuestions > 1 ? (
          <QuestionNavIcons
            currentIndex={currentIndex}
            totalQuestions={totalQuestions}
            draft={draft}
          />
        ) : null
      }
    >
      {body}
    </ToolCallItem>
  );
};

export { QuestionAnswerBlock as QuestionBlock };
export default QuestionAnswerBlock;
