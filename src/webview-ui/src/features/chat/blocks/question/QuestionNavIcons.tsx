/**
 * ------------------------------------------------------------------
 * Question Nav Icons
 * ------------------------------------------------------------------
 * Nút chuyển câu trên header.
 *
 * Main functions:
 * - QuestionNavIcons() : Nút trước/sau
 * ------------------------------------------------------------------
 */

import React from "react";

interface QuestionNavIconsProps {
  currentIndex: number;
  totalQuestions: number;
  draft: { goPrev: () => void; goNext: () => void };
}

const QuestionNavIcons: React.FC<QuestionNavIconsProps> = ({
  currentIndex,
  totalQuestions,
  draft,
}) => {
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

export default QuestionNavIcons;
