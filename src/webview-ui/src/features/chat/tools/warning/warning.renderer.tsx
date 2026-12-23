/**
 * ------------------------------------------------------------------
 * Warning Renderer
 * ------------------------------------------------------------------
 * Render khối cảnh báo kèm nhãn.
 *
 * Main features:
 * - WarningRenderer : Render khối cảnh báo kèm nhãn
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import "../../tools/shared/shared-blocks.css";
import React from "react";

// ── Components ──
import WarningBlock from "./WarningBlock";


// ─── Interfaces ──────────────────────────────────────────────────────────────

interface WarningRendererProps {
  label: string;
  message: string;
  warningColor?: string;

}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer for warning blocks
 * Displays warning messages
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