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
import {
  Question,
  QuestionAnswer,
} from "@/features/chat/types/chat/message.types";
import SingleChoiceQuestion from "./SingleChoiceQuestion";
import MultiChoiceQuestion from "./MultiChoiceQuestion";
import TextQuestion from "./TextQuestion";
import ConfirmQuestion from "./ConfirmQuestion";
import QuestionSummary from "./QuestionSummary";
import { ToolRow } from "../shared/tool-row";
import { useQuestionDraft } from "@/features/chat/hooks/tools/useQuestionDraft";
import "./QuestionBlock.css";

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

  const renderQuestionContent = () => {
    switch (currentQuestion.type) {
      case "single":
        return (
          <SingleChoiceQuestion
            q={currentQuestion}
            selectedValue={(answers[currentQuestion.id]?.value as string) || ""}
            customValue={customValues[currentQuestion.id] || ""}
            disabled={disabled}
            isAllAnswered={isAllAnswered}
            textareaRefs={textareaRefs}
            onSelect={draft.handleSingleSelect}
            onCustomValueChange={(value) =>
              draft.handleSingleCustomChange(currentQuestion.id, value)
            }
            onCustomInputBlur={(value) =>
              draft.handleSingleCustomBlur(currentQuestion.id, value)
            }
          />
        );
      case "multi":
        return (
          <MultiChoiceQuestion
            q={currentQuestion}
            selectedValues={
              (selectedOptions[currentQuestion.id] as string[]) || []
            }
            customValue={multiCustomValues[currentQuestion.id] || ""}
            disabled={disabled}
            isAllAnswered={isAllAnswered}
            isAnswered={!!answers[currentQuestion.id]}
            textareaRefs={textareaRefs}
            onToggle={draft.handleMultiToggle}
            onCustomValueChange={(value) =>
              draft.handleMultiCustomChange(currentQuestion.id, value)
            }
          />
        );
      case "text":
        return (
          <TextQuestion
            q={currentQuestion}
            value={textInputs[currentQuestion.id] || ""}
            disabled={disabled}
            isAllAnswered={isAllAnswered}
            isAnswered={!!answers[currentQuestion.id]}
            textareaRefs={textareaRefs}
            onChange={(value) => draft.setTextInput(currentQuestion.id, value)}
            onKeyDown={handleKeyDown}
          />
        );
      case "confirm":
        return (
          <ConfirmQuestion
            q={currentQuestion}
            selectedValue={confirmValues[currentQuestion.id]}
            customValue={customValues[currentQuestion.id] || ""}
            disabled={disabled}
            isAllAnswered={isAllAnswered}
            isAnswered={!!answers[currentQuestion.id]}
            textareaRefs={textareaRefs}
            onConfirm={draft.handleConfirm}
            onCustomValueChange={(value) =>
              draft.handleConfirmCustomChange(currentQuestion.id, value)
            }
          />
        );
      default:
        return null;
    }
  };

  const renderNavIcons = () => {
    if (totalQuestions <= 1) return null;
    const iconColor = "var(--vscode-foreground)";
    const bgColor = `color-mix(in srgb, ${iconColor} 10%, transparent)`;
    return (
      <div style={{ display: "flex", gap: "2px", alignItems: "center" }}>
        <button
          onClick={draft.goPrev}
          disabled={currentIndex === 0}
          style={{
            background: currentIndex === 0 ? "transparent" : bgColor,
            border: "none",
            color: iconColor,
            cursor: currentIndex === 0 ? "default" : "pointer",
            opacity: currentIndex === 0 ? 0.3 : 0.8,
            padding: "4px 6px",
            borderRadius: "4px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          title="Previous question"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <button
          onClick={draft.goNext}
          disabled={currentIndex === totalQuestions - 1}
          style={{
            background:
              currentIndex === totalQuestions - 1 ? "transparent" : bgColor,
            border: "none",
            color: iconColor,
            cursor: currentIndex === totalQuestions - 1 ? "default" : "pointer",
            opacity: currentIndex === totalQuestions - 1 ? 0.3 : 0.8,
            padding: "4px 6px",
            borderRadius: "4px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          title="Next question"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
    );
  };

  if (isSummaryMode) {
    return (
      <ToolRow toolIcon="question" name="Question" tone="success">
        <QuestionSummary
          questions={questions}
          answers={answers}
          title={title}
        />
      </ToolRow>
    );
  }

  return (
    <ToolRow
      toolIcon="question"
      name="Question"
      tone={isAllAnswered ? "success" : "pending"}
      trailing={isAllAnswered ? renderNavIcons() : undefined}
    >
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

        <div style={{ padding: "2px 0" }}>{renderQuestionContent()}</div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "8px",
            marginTop: "12px",
          }}
        >
          <span
            style={{
              fontSize: "11px",
              color: "var(--vscode-descriptionForeground)",
              opacity: 0.6,
            }}
          >
            {currentIndex + 1} of {totalQuestions}
          </span>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <button
              onClick={draft.skip}
              disabled={disabled}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 12px",
                backgroundColor: "transparent",
                color: "var(--vscode-descriptionForeground)",
                border: "none",
                borderRadius: "4px",
                fontSize: "11px",
                cursor: "pointer",
                opacity: 0.7,
                transition: "all 0.15s ease",
                textDecoration: "none",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = "1";
                e.currentTarget.style.textDecoration = "underline";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = "0.7";
                e.currentTarget.style.textDecoration = "none";
              }}
            >
              <span
                className="codicon codicon-chevron-right"
                style={{ fontSize: "12px" }}
              />
              <span>Skip</span>
            </button>

            <button
              onClick={draft.goPrev}
              disabled={currentIndex === 0}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 12px",
                backgroundColor:
                  currentIndex === 0
                    ? "transparent"
                    : "color-mix(in srgb, var(--vscode-descriptionForeground) 15%, transparent)",
                color: "var(--vscode-descriptionForeground)",
                border: "none",
                borderRadius: "4px",
                fontSize: "11px",
                lineHeight: "1",
                cursor: currentIndex === 0 ? "not-allowed" : "pointer",
                opacity: currentIndex === 0 ? 0.4 : 1,
                transition: "all 0.15s ease",
                minHeight: "0",
              }}
              onMouseEnter={(e) => {
                if (currentIndex !== 0) {
                  e.currentTarget.style.backgroundColor =
                    "color-mix(in srgb, var(--vscode-descriptionForeground) 25%, transparent)";
                }
              }}
              onMouseLeave={(e) => {
                if (currentIndex !== 0) {
                  e.currentTarget.style.backgroundColor =
                    "color-mix(in srgb, var(--vscode-descriptionForeground) 15%, transparent)";
                }
              }}
            >
              <span
                className="codicon codicon-arrow-left"
                style={{
                  fontSize: "11px",
                  lineHeight: "1",
                  display: "flex",
                  alignItems: "center",
                }}
              />
              <span
                style={{
                  lineHeight: "1",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                Previous
              </span>
            </button>

            <button
              onClick={draft.advance}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 14px",
                backgroundColor: isLastQuestion
                  ? "color-mix(in srgb, var(--vscode-button-background) 20%, transparent)"
                  : "color-mix(in srgb, var(--vscode-descriptionForeground) 15%, transparent)",
                color: isLastQuestion
                  ? "var(--vscode-button-background)"
                  : "var(--vscode-descriptionForeground)",
                border: "none",
                borderRadius: "4px",
                fontSize: "11px",
                fontWeight: 500,
                lineHeight: "1",
                cursor: "pointer",
                opacity: 1,
                transition: "all 0.15s ease",
                minHeight: "0",
              }}
              onMouseEnter={(e) => {
                if (isLastQuestion) {
                  e.currentTarget.style.backgroundColor =
                    "var(--vscode-button-background)";
                  e.currentTarget.style.color = "var(--vscode-button-foreground)";
                } else {
                  e.currentTarget.style.backgroundColor =
                    "color-mix(in srgb, var(--vscode-descriptionForeground) 25%, transparent)";
                }
              }}
              onMouseLeave={(e) => {
                if (isLastQuestion) {
                  e.currentTarget.style.backgroundColor =
                    "color-mix(in srgb, var(--vscode-button-background) 20%, transparent)";
                  e.currentTarget.style.color = "var(--vscode-button-background)";
                } else {
                  e.currentTarget.style.backgroundColor =
                    "color-mix(in srgb, var(--vscode-descriptionForeground) 15%, transparent)";
                }
              }}
            >
              <span
                style={{
                  lineHeight: "1",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {isLastQuestion ? "Complete" : "Next"}
              </span>
              <span
                className="codicon codicon-arrow-right"
                style={{
                  fontSize: "11px",
                  lineHeight: "1",
                  display: "flex",
                  alignItems: "center",
                }}
              />
            </button>
          </div>
        </div>
      </div>
    </ToolRow>
  );
};

export { QuestionAnswerBlock as QuestionBlock };
export default QuestionAnswerBlock;