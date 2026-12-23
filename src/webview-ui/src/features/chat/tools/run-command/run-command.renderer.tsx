/**
 * ------------------------------------------------------------------
 * Run Command Renderer
 * ------------------------------------------------------------------
 * Render tool run_command: terminal, trạng thái chạy và kết quả.
 *
 * Main features:
 * - RunCommandRenderer : Render tool run_command
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { TOOL_IDS } from "../tool-ids";
import React from "react";

// ── Hooks ──

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Constants ──

import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";

// ── Types ──
import { ToolAction } from "../../processing/parsers/response/response.parser";
import { Message } from "../../types/chat/message.types";

// ── Utils ──

// ── UI ──


// ── Components ──
import { ToolRow } from "../shared/tool-row";
import { TerminalBlock } from "./TerminalBlock";
import { userFinishedActions } from "./user-finished";
import ErrorBlock from "../error/ErrorBlock";

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface RunCommandRendererProps {
  action: ToolAction;
  actionIndex: number;
  messageId: string;
  isActionClicked: boolean;
  isRejected?: boolean;
  isActiveGroup?: boolean;
  isLastMessage?: boolean;
  toolOutputs?: Record<
    string,
    { output: string; isError: boolean; terminalId?: string }
  >;

  nextUserMessage?: Message;
  rootPath?: string;
  onToolClick: (
    action: ToolAction,
    messageId: string,
    index: number,
  ) => void;
  storedOutput?: string | null;
  isDisplayOnly?: boolean;
}

// ─── Component ───────────────────────────────────────────────────────────────

export const RunCommandRenderer: React.FC<RunCommandRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isRejected: isRejectedProp,
  isActiveGroup,
  toolOutputs,
  nextUserMessage,
  rootPath,
  onToolClick,
  storedOutput,
  isDisplayOnly = false,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(true);
  const [isRejectedLocal, setIsRejectedLocal] = React.useState(false);
  const actionId = `${messageId}-action-${actionIndex}`;
  const outputData = toolOutputs?.[actionId];

  // Detect rejection from output message or local state
  const isRejectedFromOutput = outputData?.output?.includes("rejected by user");
  const isRejected = isRejectedProp || isRejectedLocal || isRejectedFromOutput;

  // Listen for markActionRejected window messages (fired by useToolExecution)
  React.useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (
        event.data?.command === "markActionRejected" &&
        event.data?.actionId === actionId
      ) {
        setIsRejectedLocal(true);
      }
    };
    extensionService.addMessageListener( handler);
    return () => extensionService.removeMessageListener( handler);
  }, [actionId]);

  // Check if action has validation error
  const hasValidationError = !!action.isError;

  const commandText = action.params.command || "";


  let extractedOutput: string | undefined;
  if (!outputData?.output && nextUserMessage?.content) {
    if (commandText) {
      const escaped = commandText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = new RegExp(
        `Output: \\[run_command for '${escaped}'.*?\\][^\\n]*\\n\\s*\`\`\`\\n([\\s\\S]*?)\\n\\s*\`\`\``,
      ).exec(nextUserMessage.content);
      if (match?.[1]) extractedOutput = match[1];
    }
  }

  const terminalId =
    (outputData as any)?.terminalId;
  const hasOutput = !!outputData || !!extractedOutput || !!storedOutput;

  const isCommandDone = !!(outputData as any)?.done;
  const isTerminalBusy =
    !isDisplayOnly &&
    !isRejected &&
    isActionClicked &&
    !isCommandDone &&
    (terminalId ? !outputData?.isError : !hasOutput);

  const isLoading = isActionClicked && (!hasOutput || isTerminalBusy);
  const isCompleted = isDisplayOnly ? true : hasOutput && !isTerminalBusy;

  // ASSUMED: chỉ đo được thời gian của lệnh chạy trong phiên webview hiện tại
  const startedAtRef = React.useRef<number | null>(null);
  const [duration, setDuration] = React.useState<string>();
  React.useEffect(() => {
    if (isLoading) {
      startedAtRef.current ??= Date.now();
    } else if (isCompleted && startedAtRef.current) {
      setDuration(`${((Date.now() - startedAtRef.current) / 1000).toFixed(1)}s`);
      startedAtRef.current = null;
    }
  }, [isLoading, isCompleted]);

  const finalOutput = outputData?.output || extractedOutput || storedOutput || "";
  const exitMatch = /Error - Exit code (\d+)/.exec(finalOutput);
  const statusText = isTerminalBusy
    ? "running"
    : isCompleted && !isDisplayOnly
      ? `exit ${exitMatch ? exitMatch[1] : outputData?.isError ? 1 : 0}`
      : undefined;

  const workspacePath: string =
    (window as any).__zenWorkspaceFolderPath || rootPath || "";
  const rawFolder: string = action.params.folder_path || action.params.cwd || "";
  const trimmedFolder = rawFolder.replace(/^\.\//, "").replace(/\/+$/, "");
  const isWorkspaceFolder =
    !trimmedFolder ||
    trimmedFolder === "." ||
    trimmedFolder === workspacePath.replace(/\/+$/, "");

  // Lệnh đang chạy hoặc chờ duyệt rủi ro phải mở để còn nhập input / bấm duyệt
  const showDetail =
    !isCollapsed || isTerminalBusy;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        paddingBottom: "4px",
        marginBottom: "2px",
      }}
    >
      <ToolRow
        toolIcon="terminal"
        name={getToolLabel(TOOL_IDS.RUN_COMMAND)}
        value={commandText.split("\n")[0]}
        branch
        subText={isWorkspaceFolder ? undefined : rawFolder}
        tone={isRejected ? "error" : isDisplayOnly || isCompleted ? "success" : "pending"}
        isPartial={isTerminalBusy}
        tooltip={commandText}
        onClick={() => {
          setIsCollapsed((v) => !v);
        }}
        trailing={
          <span
            className={`codicon codicon-chevron-${showDetail ? "down" : "right"}`}
            style={{ fontSize: "10px", opacity: 0.5 }}
          />
        }
      >

      {/* ─── Main Content Area ─── */}
      {!showDetail ? null : isRejected ? (
        <TerminalBlock
          logs=""
          initialCommand={action.params.command}
          cwd={action.params.cwd || rootPath}
          rejectedOutline
        />
      ) : (
        <>
          {/* 1. Always show Terminal Block first to keep UI consistent */}
          <TerminalBlock
            logs={
              isDisplayOnly
                ? "This command was executed by the AI in a sandbox and did not run locally."
                : outputData?.output || extractedOutput || storedOutput || ""
            }
            initialCommand={action.params.command}
            cwd={action.params.cwd || rootPath}
            status={statusText}
            duration={duration}
            footer={
              isTerminalBusy ? (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    userFinishedActions.add(actionId);
                    extensionService.postMessage({
                      command: "closeTerminal",
                      actionId,
                      terminalId,
                    });
                  }}
                  title="Finish output, end the process and remove the terminal"
                  style={{
                    background:
                      "color-mix(in srgb, var(--vscode-errorForeground, #f44336) 10%, transparent)",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--vscode-errorForeground, #f44336)",
                    padding: "4px 8px",
                    borderRadius: "6px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "11px",
                    fontWeight: 600,
                    gap: "6px",
                    height: "24px",
                  }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <rect x="6" y="6" width="12" height="12" />
                  </svg>
                  Finish
                </button>
              ) : undefined
            }
            onInput={
              isTerminalBusy
                ? (data: any) => {
                    if (terminalId)
                      extensionService.postMessage({
                        command: "terminalInput",
                        terminalId,
                        data,
                      });
                  }
                : undefined
            }
          />

        </>
      )}
      {hasValidationError && action.errorMessage && (
        <ErrorBlock
          content={`Validation Error: ${action.errorMessage}`}
          compact={true}
          maxHeight="300px"
        />
      )}
      </ToolRow>
    </div>
  );
};
