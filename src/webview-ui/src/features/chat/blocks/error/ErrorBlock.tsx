/**
 * ------------------------------------------------------------------
 * Error Block
 * ------------------------------------------------------------------
 * Khối hiển thị thông báo lỗi, phân tích lỗi hệ thống thành câu dễ đọc.
 *
 * Main features:
 * - ErrorBlock : Component hiển thị lỗi
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React, { useState } from "react";
import "../../components/chatbody/toolcallitem/ToolCallItem";
document.head.appendChild(
  Object.assign(document.createElement("style"), {
    textContent: `
.error-block { border: none; background: transparent; overflow: visible; }
.error-block.terminal-block .terminal-block-header { border-bottom: none; }
.error-block-content { padding: 8px 12px 12px 12px; font-family: var(--vscode-editor-font-family, monospace); font-size: 12px; line-height: 1.6; color: var(--vscode-editor-foreground); white-space: pre-wrap; word-break: break-word; overflow-wrap: break-word; max-height: 400px; overflow-y: auto; border: 1px solid color-mix(in srgb, var(--vscode-errorForeground, #f44336) 40%, transparent); border-radius: 6px; background: color-mix(in srgb, var(--vscode-errorForeground, #f44336) 6%, transparent); margin: 4px 12px 8px 0; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--vscode-errorForeground, #f44336) 50%, transparent) transparent; }
.error-block-content::-webkit-scrollbar { width: 1px; }
.error-block-content::-webkit-scrollbar-track { background: transparent; }
.error-block-content::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--vscode-errorForeground, #f44336) 50%, transparent); border-radius: 2px; }
.error-block-content::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--vscode-errorForeground, #f44336) 80%, transparent); }
.error-scrollbar::-webkit-scrollbar { width: 8px; }
.error-scrollbar::-webkit-scrollbar-track { background: transparent; }
.error-scrollbar::-webkit-scrollbar-thumb { background: var(--vscode-errorForeground, #f44336); border-radius: 4px; }
.error-scrollbar::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--vscode-errorForeground, #f44336) 120%, black); }
`,
  }),
);

interface ErrorBlockProps {
  content: string;

  compact?: boolean;
  maxHeight?: string;
}

// Parse error message to extract meaningful information
const parseErrorMessage = (msg: string): string => {
  const enoentMatch = msg.match(
    /ENOENT: no such file or directory, open '([^']+)'/,
  );
  if (enoentMatch) {
    const filePath = enoentMatch[1];
    const fileName = filePath.split("/").pop() || filePath;
    return `Error: ${fileName} does not exist`;
  }

  // EACCES: permission denied, open '/path/to/file'
  const eaccesMatch = msg.match(/EACCES: permission denied, open '([^']+)'/);
  if (eaccesMatch) {
    const filePath = eaccesMatch[1];
    const fileName = filePath.split("/").pop() || filePath;
    return `Error: Permission denied to access ${fileName}`;
  }

  // EISDIR: illegal operation on a directory, read '/path/to/dir'
  const eisdirMatch = msg.match(
    /EISDIR: illegal operation on a directory, (?:open|read) '([^']+)'/,
  );
  if (eisdirMatch) {
    const dirPath = eisdirMatch[1];
    const dirName = dirPath.split("/").pop() || dirPath;
    return `Error: ${dirName} is a directory, not a file`;
  }

  // ENOTDIR: not a directory, open '/path/to/file'
  const enotdirMatch = msg.match(/ENOTDIR: not a directory, open '([^']+)'/);
  if (enotdirMatch) {
    const filePath = enotdirMatch[1];
    const fileName = filePath.split("/").pop() || filePath;
    return `Error: ${fileName} is not a directory`;
  }

  // Generic: remove "Error - " prefix if present
  let cleaned = msg.replace(/^Error - /, "");
  // Remove full path if present (keep only filename)
  // Match paths like /path/to/file but NOT XML closing tags like </tag>
  cleaned = cleaned.replace(/(?<!<)\/[^\s<>]+/g, (match) => {
    const parts = match.split("/");
    return parts.length > 1 ? parts[parts.length - 1] : match;
  });
  return cleaned;
};

const ErrorBlock: React.FC<ErrorBlockProps> = ({
  content,
  compact = false,
  maxHeight,
}) => {
  const errorColor = "var(--vscode-errorForeground, #f44336)";

  // Extract the actual error message (remove "Error:" prefix if present)
  const cleanContent = content.replace(/^Error:\s*/i, "");

  // Parse error code from "[CODE] message" format
  const codeMatch = cleanContent.match(/^\[([^\]]+)\]\s*(.*)/s);
  let displayMessage = codeMatch ? codeMatch[2] : cleanContent;

  // Parse and simplify error message
  displayMessage = parseErrorMessage(displayMessage);

  // Compact inline style (like GrepBlock error)
  if (compact) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "6px",
          padding: "5px 8px",
          backgroundColor:
            "color-mix(in srgb, var(--vscode-errorForeground) 4%, transparent)",
          border:
            "1px solid color-mix(in srgb, var(--vscode-errorForeground) 20%, transparent)",
          borderRadius: "4px",
          maxHeight: maxHeight,
          overflowY: maxHeight ? "auto" : "visible",
          // @ts-ignore - CSS custom scrollbar properties
          scrollbarColor: `${errorColor} transparent`,
          scrollbarWidth: "thin",
        }}
        className="error-scrollbar"
      >
        <span
          className="codicon codicon-error"
          style={{
            fontSize: "11px",
            color: "var(--vscode-errorForeground)",
            opacity: 0.7,
            marginTop: "1px",
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontSize: "11px",
            color: "var(--vscode-errorForeground)",
            opacity: 0.85,
            fontFamily: "var(--vscode-editor-font-family, monospace)",
            wordBreak: "break-word",
          }}
        >
          {displayMessage}
        </span>
      </div>
    );
  }

  // Full header style (original ErrorBlock) - header removed, only error content remains
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        paddingBottom: "0px",
      }}
    >
      <div
        className="terminal-block error-block"
        style={{
          backgroundColor: "transparent",
          borderRadius: "0px",
          overflow: "visible",
        }}
      >
        <div
          style={{
            marginTop: "4px",
            maxHeight: maxHeight,
            overflowY: maxHeight ? "auto" : "visible",
            // @ts-ignore - CSS custom scrollbar properties
            scrollbarColor: `${errorColor} transparent`,
            scrollbarWidth: "thin",
          }}
          className="error-scrollbar"
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "6px",
              padding: "5px 8px",
              backgroundColor:
                "color-mix(in srgb, var(--vscode-errorForeground) 4%, transparent)",
              border:
                "1px solid color-mix(in srgb, var(--vscode-errorForeground) 20%, transparent)",
              borderRadius: "4px",
            }}
          >
            <span
              className="codicon codicon-error"
              style={{
                fontSize: "11px",
                color: "var(--vscode-errorForeground)",
                opacity: 0.7,
                marginTop: "1px",
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: "11px",
                color: "var(--vscode-errorForeground)",
                opacity: 0.85,
                fontFamily: "var(--vscode-editor-font-family, monospace)",
                wordBreak: "break-word",
              }}
            >
              {displayMessage}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ErrorBlock;
