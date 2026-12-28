/**
 * ------------------------------------------------------------------
 * Question Footer
 * ------------------------------------------------------------------
 * Thanh Skip/Previous/Next.
 *
 * Main functions:
 * - QuestionFooter() : Nút điều hướng câu hỏi
 * ------------------------------------------------------------------
 */

import React from "react";

interface QuestionFooterProps {
  draft: { skip: () => void; goPrev: () => void; advance: () => void };
  currentIndex: number;
  totalQuestions: number;
  isLastQuestion: boolean;
  disabled: boolean;
}

const QuestionFooter: React.FC<QuestionFooterProps> = ({
  draft,
  currentIndex,
  totalQuestions,
  isLastQuestion,
  disabled,
}) => (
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
);

export default QuestionFooter;
