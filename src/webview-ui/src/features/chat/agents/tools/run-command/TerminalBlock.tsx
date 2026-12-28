/**
 * ------------------------------------------------------------------
 * Terminal Block
 * ------------------------------------------------------------------
 * Khối terminal xterm hiển thị log lệnh, trạng thái và thanh nhập.
 *
 * Main features:
 * - TerminalBlock : Component terminal hiển thị output lệnh
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import "../../../components/chatbody/toolcallitem/ToolCallItem";
import React, { useEffect, useRef, useState } from "react";
import { Terminal } from "xterm";
import { Check, Copy, Loader2 } from "lucide-react";
import { FitAddon } from "xterm-addon-fit";
import "xterm/css/xterm.css";

document.head.appendChild(
  Object.assign(document.createElement("style"), {
    textContent: `
.terminal-block-container { display: flex; flex-direction: column; background-color: var(--vscode-editor-background); border-radius: 6px; overflow: hidden; font-family: var(--vscode-editor-font-family, "Courier New", Courier, monospace); border: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.08)); }
.terminal-block.git-tool .terminal-block-header { border-bottom: none; background-color: transparent; }
.terminal-status-dot { flex-shrink: 0; }
.terminal-status-spinner { color: var(--vscode-charts-blue, #3b82f6); animation: terminal-status-spin 1s linear infinite; }
@keyframes terminal-status-spin { to { transform: rotate(360deg); } }
.terminal-sub-info { font-size: 11px; opacity: 0.5; font-family: var(--vscode-font-family); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-left: 0; position: relative; display: flex; align-items: center; height: 18px; margin-top: -2px; }
.terminal-sub-info.error-sub-info { font-size: var(--vscode-font-size, 13px); opacity: 1; color: var(--vscode-foreground); height: auto; white-space: normal; overflow: visible; text-overflow: unset; line-height: 1.5; padding-top: 2px; padding-bottom: 4px; }
.terminal-sub-info::before { content: ""; position: absolute; left: 15px; top: -8px; width: 10px; height: 16px; border-left: 2px solid var(--vscode-panel-border, var(--vscode-widget-border, rgba(128, 128, 128, 0.3))); border-bottom: 2px solid var(--vscode-panel-border, var(--vscode-widget-border, rgba(128, 128, 128, 0.3))); border-bottom-left-radius: 4px; transform: translateX(-1px); }
.terminal-state-badge { font-size: 10px; padding: 1px 6px; border-radius: 10px; background-color: var(--vscode-badge-background, #4d4d4d); color: var(--vscode-badge-foreground, #ffffff); opacity: 0.8; font-weight: 600; }
.header-actions { display: flex; align-items: center; gap: 8px; }
.execute-button-minimal:hover { color: var(--vscode-button-hoverBackground) !important; background-color: color-mix(in srgb, var(--vscode-foreground) 10%, transparent) !important; }
.terminal-cmd-area .terminal-copy-btn, .terminal-output-copy-btn { opacity: 0; pointer-events: none; transition: opacity 0.15s, background-color 0.15s ease, color 0.15s ease; padding: 5px; border-radius: 6px; flex-shrink: 0; border: none; background-color: rgba(128, 128, 128, 0.1); color: var(--vscode-editor-foreground, #cccccc); cursor: pointer; display: flex; align-items: center; justify-content: center; }
.terminal-output-copy-btn { position: absolute; top: 4px; right: 8px; z-index: 10; background-color: var(--vscode-editor-background); }
.terminal-cmd-area:hover .terminal-copy-btn { opacity: 1; pointer-events: auto; }
.terminal-output-area:hover .terminal-output-copy-btn { opacity: 1; pointer-events: auto; }
.terminal-copy-btn:hover, .terminal-output-copy-btn:hover { opacity: 1 !important; pointer-events: auto !important; background-color: rgba(128, 128, 128, 0.2); color: var(--vscode-editor-foreground, #cccccc); }
.terminal-output-copy-btn:hover { background-color: var(--vscode-list-hoverBackground, var(--vscode-editor-background)); }
.terminal-content-wrapper { padding: 2px 10px 6px; overflow-y: auto; overflow-x: hidden; background-color: var(--vscode-editor-background); scrollbar-width: thin; scrollbar-color: transparent transparent; }
.terminal-content-wrapper:hover { scrollbar-color: var(--vscode-scrollbarSlider-background, rgba(121, 121, 121, 0.4)) transparent; }
.terminal-content-wrapper:hover::-webkit-scrollbar-thumb { background: var(--vscode-scrollbarSlider-background, rgba(121, 121, 121, 0.4)); }
.terminal-richtext-fallback { padding: 8px 4px; font-size: 13px; line-height: 1.5; color: var(--vscode-editor-foreground); font-family: var(--vscode-editor-font-family, monospace); white-space: pre-wrap; word-break: break-all; }
.xterm-container { width: 100%; height: 100%; }
.xterm .xterm-viewport { background-color: transparent !important; }
.xterm .xterm-screen { padding: 0; }
.xterm .xterm-cursor-layer { display: none !important; }
.xterm .xterm-cursor { display: none !important; }
.terminal-content-wrapper::-webkit-scrollbar { width: 8px; }
.terminal-content-wrapper::-webkit-scrollbar-track { background: transparent; margin: 0; }
.terminal-content-wrapper::-webkit-scrollbar-thumb { background: transparent; border-radius: 4px; border: 2px solid transparent; background-clip: padding-box; }
.terminal-content-wrapper::-webkit-scrollbar-thumb:hover { background: var(--vscode-scrollbarSlider-hoverBackground, rgba(100, 100, 100, 0.7)); background-clip: padding-box; }
`,
  }),
);

interface TerminalBlockProps {
  logs: string;
  maxHeight?: number;
  rows?: number;
  initialCommand?: string;
  cwd?: string;
  onInput?: (data: string) => void;
  rejectedOutline?: boolean;
  status?: string;
  duration?: string;
  footer?: React.ReactNode;
}

const TERMINAL_DIVIDER =
  "1px dashed color-mix(in srgb, var(--vscode-descriptionForeground, #888) 35%, transparent)";

const TerminalInputBar: React.FC<{ onInput: (data: string) => void }> = ({
  onInput,
}) => {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === "c") {
      const selection = window.getSelection()?.toString();
      if (!selection && !value) {
        e.preventDefault();
        onInput("\x03");
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onInput(value + "\n");
      setValue("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    const ta = e.target;
    ta.style.height = "auto";
    const lineHeight = 18;
    ta.style.height = Math.min(ta.scrollHeight, lineHeight * 3) + "px";
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        padding: "4px 10px",
        borderTop: TERMINAL_DIVIDER,
        backgroundColor: "var(--vscode-editor-background)",
      }}
    >
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder="type and press Enter…"
        rows={1}
        style={{
          flex: 1,
          background: "none",
          border: "none",
          outline: "none",
          resize: "none",
          overflow: "hidden",
          color: "var(--vscode-editor-foreground)",
          fontFamily: "var(--vscode-editor-font-family, monospace)",
          fontSize: "12px",
          lineHeight: "18px",
          padding: 0,
          minHeight: "18px",
          maxHeight: "54px",
        }}
      />
    </div>
  );
};

/** Helper: Read a CSS custom property value from the document root.
 *  Returns the resolved value or fallback if unavailable.
 *  This is needed because xterm.js requires actual color values,
 *  not CSS var() strings which it cannot parse. */
const getCSSVar = (name: string, fallback: string): string => {
  if (typeof document === "undefined" || !document.documentElement)
    return fallback;
  const styles = getComputedStyle(document.documentElement);
  const value = styles.getPropertyValue(name).trim();
  return value || fallback;
};

/** Build xterm.js theme object by reading VS Code CSS variables from the DOM.
 *  Simplified version — only foreground/background/cursor are needed
 *  since terminal output is monochrome (no ANSI color codes). */
const buildXtermTheme = () => ({
  background: "transparent",
  foreground: getCSSVar("--vscode-editor-foreground", "#cccccc"),
  cursor: getCSSVar("--vscode-editor-foreground", "#cccccc"),
});

export const TerminalBlock: React.FC<TerminalBlockProps> = ({
  logs,
  maxHeight = 400,
  initialCommand,
  cwd,
  rows = 22,
  onInput,
  rejectedOutline,
  status,
  duration,
  footer,
}) => {
  const terminalRef = useRef<HTMLDivElement>(null);

  const formatCommand = (cmd: string) => {
    if (!cmd) return "";
    const lines = cmd.split("\n");
    if (lines.length > 3) {
      return lines.slice(0, 3).join("\n") + "\n...";
    }
    return cmd;
  };

  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [isXtermVisible, setIsXtermVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [physicalLineCount, setPhysicalLineCount] = useState(0);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedOut, setCopiedOut] = useState(false);
  const canExpand = physicalLineCount > 15;

  const toggleExpand = () => {
    if (canExpand) setIsExpanded((v) => !v);
  };

  const stripAnsi = (str: string) =>
    str
      .replace(/\x1B\[[0-9;?]*[A-Za-z~]/g, "")
      .replace(/\x1b\].*?(\x07|\x1b\\)/g, "");

  useEffect(() => {
    const shouldShow = !!logs;
    if (shouldShow) {
      setIsXtermVisible(true);
    } else {
      setIsXtermVisible(false);
    }
  }, [logs]);

  useEffect(() => {
    if (!isXtermVisible || !terminalRef.current) return;

    if (!xtermRef.current) {
      const term = new Terminal({
        cursorBlink: false,
        cursorStyle: "block",
        disableStdin: true,
        fontSize: 12,
        fontFamily:
          'var(--vscode-editor-font-family, "Courier New", Courier, monospace)',
        theme: buildXtermTheme(),
        allowProposedApi: true,
        rows: rows,
        cols: 80,
        convertEol: true,
      });

      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(terminalRef.current);
      fitAddon.fit();

      xtermRef.current = term;
      fitAddonRef.current = fitAddon;

      term.attachCustomKeyEventHandler(() => false);

      const handleResize = () => {
        fitAddon.fit();
      };
      window.addEventListener("resize", handleResize);

      return () => {
        term.dispose();
        window.removeEventListener("resize", handleResize);
        xtermRef.current = null;
        lastWrittenLogsRef.current = "";
      };
    }
  }, [isXtermVisible]);

  const lastWrittenLogsRef = useRef("");

  useEffect(() => {
    if (xtermRef.current && isXtermVisible) {
      const trimmedLogs = logs.replace(/[\r\n]+$/, "");

      if (!trimmedLogs.startsWith(lastWrittenLogsRef.current)) {
        xtermRef.current.reset();
        xtermRef.current.write(trimmedLogs);
        lastWrittenLogsRef.current = trimmedLogs;
      } else if (trimmedLogs.length > lastWrittenLogsRef.current.length) {
        const newData = trimmedLogs.substring(
          lastWrittenLogsRef.current.length,
        );
        xtermRef.current.write(newData);
        lastWrittenLogsRef.current = trimmedLogs;
      }

      const logicalLines = trimmedLogs.split(/\n/);
      const terminalCols = xtermRef.current.cols || 80;
      let count = 0;
      logicalLines.forEach((line) => {
        const cleanLine = stripAnsi(line);
        count += Math.max(1, Math.ceil(cleanLine.length / terminalCols));
      });

      if (physicalLineCount !== count) setPhysicalLineCount(count);

      const effectiveMaxRows = isExpanded ? rows : 15;
      const targetRows = Math.max(1, Math.min(effectiveMaxRows, count));

      if (xtermRef.current.rows !== targetRows) {
        xtermRef.current.resize(terminalCols, targetRows);
      }

      xtermRef.current.options.theme = {
        ...xtermRef.current.options.theme,
        cursor: "transparent",
      };
    }
  }, [logs, isXtermVisible, rows, isExpanded]);

  // Shared text style — same font/size/color for both command and output areas
  const terminalTextStyle: React.CSSProperties = {
    fontFamily:
      'var(--vscode-editor-font-family, "Courier New", Courier, monospace)',
    fontSize: "12px",
    color: "var(--vscode-editor-foreground, #cccccc)",
    lineHeight: "1.5",
  };

  const copyToClipboard = async (text: string, onSuccess?: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess?.();
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  const handleCopyCommand = () => {
    copyToClipboard(initialCommand || "", () => {
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1500);
    });
  };

  const handleCopyOutput = () => {
    copyToClipboard(logs, () => {
      setCopiedOut(true);
      setTimeout(() => setCopiedOut(false), 1500);
    });
  };

  return (
    <div
      className="terminal-block-container"
      style={
        rejectedOutline
          ? {
              outline:
                "1px solid color-mix(in srgb, var(--vscode-errorForeground, #f44336) 60%, transparent)",
              borderRadius: "6px",
            }
          : undefined
      }
    >
      <div
        onClick={toggleExpand}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "6px 10px",
          fontSize: "11px",
          backgroundColor: "var(--vscode-editor-background)",
          color: "var(--vscode-descriptionForeground)",
          cursor: canExpand ? "pointer" : "default",
          userSelect: "none",
        }}
      >
        <span
          style={{
            marginRight: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          {status === "running" && (
            <Loader2 size={12} className="terminal-status-spinner" />
          )}
          {[status, duration].filter(Boolean).join(" · ")}
        </span>
        {[
          { label: "Command", copied: copiedCmd, onCopy: handleCopyCommand },
          { label: "Output", copied: copiedOut, onCopy: handleCopyOutput },
        ].map(({ label, copied, onCopy }) => (
          <button
            key={label}
            title={`Copy ${label.toLowerCase()}`}
            onClick={(e) => {
              e.stopPropagation();
              onCopy();
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: 0,
              background: "transparent",
              border: "none",
              color: "inherit",
              fontSize: "inherit",
              cursor: "pointer",
            }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {label}
          </button>
        ))}
      </div>

      {/* ── OUTPUT AREA ── */}
      <div
        className="terminal-output-area"
        style={{ position: "relative", borderTop: TERMINAL_DIVIDER }}
      >
        <div
          style={{
            ...terminalTextStyle,
            padding: "6px 10px 0",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
          }}
        >
          $ {formatCommand(initialCommand || "")}
        </div>
        <div
          className="terminal-content-wrapper"
          style={{
            maxHeight: `${maxHeight}px`,
            overflowY: "auto",
            pointerEvents: "auto",
            userSelect: "none",
          }}
        >
          {isXtermVisible && (
            <div
              ref={terminalRef}
              className="xterm-container"
              onPaste={(e) => e.preventDefault()}
            />
          )}
        </div>
      </div>

      {onInput && <TerminalInputBar onInput={onInput} />}

      {footer && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            padding: "6px 10px",
            borderTop: TERMINAL_DIVIDER,
          }}
        >
          {footer}
        </div>
      )}
    </div>
  );
};
