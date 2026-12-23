/**
 * ------------------------------------------------------------------
 * Legacy Options Question
 * ------------------------------------------------------------------
 * Adapter cho định dạng câu hỏi cũ: một danh sách <option> không có
 * <q>. Parser vẫn sinh định dạng này và hội thoại đã lưu có thể chứa nó.
 *
 * Main features:
 * - LegacyOptionsQuestion : Render danh sách option chọn một
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import "../../tools/shared/shared-blocks.css";
import React from "react";
import "./QuestionBlock.css";

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface LegacyOptionsQuestionProps {
  options: string[];
  title?: string;
  selectedOption?: string;
  disabled?: boolean;
  onOptionSelect?: (option: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
const wrapperStyle = {
  display: "flex",
  flexDirection: "column" as const,
  paddingBottom: "12px",
  width: "100%",
};

const LegacyOptionsQuestion: React.FC<LegacyOptionsQuestionProps> = ({
  options,
  title,
  selectedOption,
  disabled = false,
  onOptionSelect,
}) => {
  const legacySelected = selectedOption || null;
  const legacyAnswered = !!selectedOption;
  const statusColor = legacyAnswered
    ? "var(--vscode-gitDecoration-addedResourceForeground, #3fb950)"
    : "var(--vscode-descriptionForeground)";

  return (
    <div style={wrapperStyle}>
      <div
        className="terminal-block-header"
        style={{
          paddingTop: "4px",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div className="terminal-info" style={{ flex: 1, minWidth: 0 }}>
          <div className="terminal-header-top">
            <div
              style={{
                marginTop: "1px",
                display: "flex",
                flexDirection: "column",
                gap: "2px",
                flex: 1,
                minWidth: 0,
                width: "100%",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                  flexWrap: "nowrap",
                }}
              >
                <div
                  style={{
                    position: "relative",
                    width: "16px",
                    height: "16px",
                    flexShrink: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: "2px",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      width: "16px",
                      height: "16px",
                      borderRadius: "50%",
                      border: `2px solid ${statusColor}`,
                      opacity: 0.4,
                    }}
                  />
                  <div
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      backgroundColor: statusColor,
                    }}
                  />
                </div>
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                    marginTop: "2px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      className="codicon codicon-question"
                      style={{
                        fontSize: "14px",
                        display: "flex",
                        alignItems: "center",
                      }}
                    />
                    <span className="terminal-name">QUESTION</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ paddingLeft: "36px", marginTop: "4px" }}>
        {title && (
          <div
            style={{
              fontSize: "13px",
              fontWeight: 500,
              color: "var(--vscode-foreground)",
              marginBottom: "8px",
            }}
          >
            {title}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {options.map((option) => (
            <button
              key={option}
              onClick={() => onOptionSelect?.(option)}
              disabled={disabled || legacyAnswered}
              style={{
                padding: "6px 12px",
                backgroundColor:
                  legacySelected === option
                    ? "var(--vscode-button-background)"
                    : "transparent",
                color:
                  legacySelected === option
                    ? "var(--vscode-button-foreground)"
                    : "var(--vscode-foreground)",
                border: "none",
                borderLeft: `3px solid ${legacySelected === option ? "var(--vscode-button-background)" : "var(--vscode-descriptionForeground)"}`,
                borderRadius: "0",
                cursor: disabled || legacyAnswered ? "default" : "pointer",
                fontSize: "13px",
                fontWeight: legacySelected === option ? 600 : 400,
                textAlign: "left",
                transition: "all 0.15s ease",
                opacity:
                  legacyAnswered && legacySelected !== option ? 0.5 : 1,
              }}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LegacyOptionsQuestion;
