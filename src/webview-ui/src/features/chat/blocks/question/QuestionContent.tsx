/**
 * ------------------------------------------------------------------
 * Question Content
 * ------------------------------------------------------------------
 * Render nội dung theo loại câu hỏi.
 *
 * Main functions:
 * - QuestionContent() : Chọn component theo currentQuestion.type
 * ------------------------------------------------------------------
 */

import React from "react";
import type { useQuestionDraft } from "../../hooks/tools/useQuestionDraft";
import type { Question, QuestionType } from "../../types/chat/message.types";
import ConfirmQuestion from "./ConfirmQuestion";
import MultiChoiceQuestion from "./MultiChoiceQuestion";
import SingleChoiceQuestion from "./SingleChoiceQuestion";
import TextQuestion from "./TextQuestion";

interface QuestionContentProps {
  draft: ReturnType<typeof useQuestionDraft>;
  currentQuestion: Question;
  disabled: boolean;
  textareaRefs: React.MutableRefObject<
    Record<string, HTMLTextAreaElement | null>
  >;
  onKeyDown: (e: React.KeyboardEvent) => void;
}

const RENDERERS: Record<
  QuestionType,
  (props: QuestionContentProps) => React.ReactElement
> = {
  single: ({ draft, currentQuestion, disabled, textareaRefs }) => {
    const { answers, customValues, isAllAnswered } = draft;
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
  },
  multi: ({ draft, currentQuestion, disabled, textareaRefs }) => {
    const { answers, selectedOptions, multiCustomValues, isAllAnswered } =
      draft;
    return (
      <MultiChoiceQuestion
        q={currentQuestion}
        selectedValues={(selectedOptions[currentQuestion.id] as string[]) || []}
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
  },
  text: ({ draft, currentQuestion, disabled, textareaRefs, onKeyDown }) => {
    const { answers, textInputs, isAllAnswered } = draft;
    return (
      <TextQuestion
        q={currentQuestion}
        value={textInputs[currentQuestion.id] || ""}
        disabled={disabled}
        isAllAnswered={isAllAnswered}
        isAnswered={!!answers[currentQuestion.id]}
        textareaRefs={textareaRefs}
        onChange={(value) => draft.setTextInput(currentQuestion.id, value)}
        onKeyDown={onKeyDown}
      />
    );
  },
  confirm: ({ draft, currentQuestion, disabled, textareaRefs }) => {
    const { answers, confirmValues, customValues, isAllAnswered } = draft;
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
  },
};

const QuestionContent: React.FC<QuestionContentProps> = (props) =>
  RENDERERS[props.currentQuestion.type]?.(props) ?? null;

export default QuestionContent;
