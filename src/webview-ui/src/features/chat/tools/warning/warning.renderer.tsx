import React from "react";

// COMPONENTS
import WarningBlock from "./WarningBlock";


interface WarningRendererProps {
  label: string;
  message: string;
  warningColor?: string;
  isPulsing?: boolean;
}

/**
 * Renderer for warning blocks
 * Displays warning messages with optional pulsing animation
 */
export const WarningRenderer: React.FC<WarningRendererProps> = ({
  label,
  message,
  warningColor = "var(--vscode-editorWarning-foreground, #cca700)",
}) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      {/* ASSUMED: tiêu đề đơn giản thay cho TagHeader */}
      <div className="terminal-name">{label}</div>
      <WarningBlock
        message={message}
        warningColor={warningColor}
      />
    </div>
  );
};