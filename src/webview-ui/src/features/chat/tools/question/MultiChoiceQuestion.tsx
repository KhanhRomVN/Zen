/**
 * ------------------------------------------------------------------
 * Multi Choice Question
 * ------------------------------------------------------------------
 * Câu hỏi chọn nhiều đáp án trong khối question.
 *
 * Main features:
 * - MultiChoiceQuestion : Component câu hỏi chọn nhiều
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from "react";
import { Question } from "@/features/chat/types/chat/message.types";
import "./QuestionBlock.css";

interface MultiChoiceQuestionProps {
  q: Question;
  selectedValues: string[];
  customValue: string;
  disabled: boolean;
  isAllAnswered: boolean;
  isAnswered: boolean;
  textareaRefs: React.MutableRefObject<Record<string, HTMLTextAreaElement | null>>;
  onToggle: (option: string) => void;
  onCustomValueChange: (value: string) => void;
}

/**
 * Render multi-choice question with checkboxes and "Other" input bar.
 * All state and handlers are passed via props from the parent.
 */
const MultiChoiceQuestion: React.FC<MultiChoiceQuestionProps> = ({
  q,
  selectedValues,
  customValue,
  disabled,
  isAllAnswered,
  isAnswered,
  textareaRefs,
  onToggle,
  onCustomValueChange,
}) => {
  const isDisabled = disabled || isAllAnswered;
  const selected = selectedValues;
  const originalOptions = q.options || [];
  const otherValue = selected.find((opt) => opt.startsWith("Other:"));
  const hasOtherSelected = !!otherValue;

  const rowStyle = (isSelected: boolean): React.CSSProperties => ({
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "8px 6px",
    cursor: isDisabled || isAnswered ? "default" : "pointer",
    opacity: isAnswered && !isSelected ? 0.5 : 1,
    transition: "all 0.15s ease",
  });

  const toggleOther = () => {
    if (otherValue) {
      onToggle(otherValue);
    } else if (customValue.trim()) {
      onToggle(`Other: ${customValue.trim()}`);
    } else {
      textareaRefs.current[`multi-other-${q.id}`]?.focus();
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      {originalOptions.map((option) => {
        const isSelected = selected.includes(option);
        return (
          <label key={option} style={rowStyle(isSelected)}>
            <input
              type="checkbox"
              className="question-checkbox"
              checked={isSelected}
              onChange={() => onToggle(option)}
              disabled={isDisabled}
            />
            <span style={{ fontSize: "13px" }}>{option}</span>
          </label>
        );
      })}

      <div style={rowStyle(hasOtherSelected)}>
        <input
          type="checkbox"
          className="question-checkbox"
          aria-label="Other (your opinion)"
          checked={hasOtherSelected}
          onChange={toggleOther}
          disabled={isDisabled}
        />
        <textarea
          ref={(el) => {
            textareaRefs.current[`multi-other-${q.id}`] = el;
          }}
          data-question-input
          value={customValue}
          onChange={(e) => onCustomValueChange(e.target.value)}
          placeholder="Other (your opinion)"
          disabled={isDisabled}
          rows={1}
          style={{
            flex: 1,
            padding: "2px 8px",
            backgroundColor: "transparent",
            color: "var(--vscode-foreground)",
            border: "none",
            fontSize: "13px",
            fontFamily: "inherit",
            minWidth: "60px",
            resize: "none",
            overflowY: "hidden",
            lineHeight: "1.5",
          }}
        />
      </div>
    </div>
  );
};

export default MultiChoiceQuestion;