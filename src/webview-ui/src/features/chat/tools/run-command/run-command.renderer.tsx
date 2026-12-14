import { TOOL_REGISTRY } from "../tool.registry";
import React from "react";

// HOOKS

// SERVICES
import { extensionService } from "@/shared/platform/extension.service";

// CONSTANTS
import {
  TOOL_ACTION_TYPES,
  TERMINAL_STATUS,
  type TerminalStatus,
} from "../../constants/chat.constants";
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";

// TYPES
import { ToolAction } from "../../processing/parsers/response/response.parser";
import { Message } from "../../types/message.types";

// UTILS

// ICONS
import { ShieldAlert } from "lucide-react";
import { getFolderIconPath } from "@/shared/files/file_icon_mapper.util";

// COMPONENTS
import { ToolRow } from "../shared/tool-row";
import { TerminalBlock } from "./TerminalBlock";
import ErrorBlock from "../error/ErrorBlock";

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
  terminalStatus?: Record<string, TerminalStatus>;
  nextUserMessage?: Message;
  rootPath?: string;
  onToolClick: (
    action: ToolAction,
    messageId: string,
    index: number,
    type: (typeof TOOL_ACTION_TYPES)[keyof typeof TOOL_ACTION_TYPES],
  ) => void;
  storedOutput?: string | null;
  isDisplayOnly?: boolean;
  /** Dangerous command warning info (if detected) */
  dangerousCommand?: {
    actionId: string;
    commandText: string;
    folderPath?: string;
    reason: string;
  };
  onProceedDangerousCommand?: (actionId: string) => void;
  onCancelDangerousCommand?: (actionId: string) => void;
}

export const RunCommandRenderer: React.FC<RunCommandRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isRejected: isRejectedProp,
  isActiveGroup,
  isLastMessage,
  toolOutputs,
  terminalStatus,
  nextUserMessage,
  rootPath,
  onToolClick,
  storedOutput,
  isDisplayOnly = false,
  dangerousCommand,
  onProceedDangerousCommand,
  onCancelDangerousCommand,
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

  const folderPath =
    action.params.folder_path || action.params.cwd || rootPath || "";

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
    (outputData as any)?.terminalId || action.params.terminal_id;
  const hasOutput = !!outputData || !!extractedOutput || !!storedOutput;

  const isTerminalBusy = isDisplayOnly
    ? false // display-only: không có terminal thật, không busy
    : !isRejected &&
      (hasOutput
        ? terminalStatus?.[terminalId] === TERMINAL_STATUS.BUSY
        : terminalId
          ? terminalStatus?.[terminalId] === TERMINAL_STATUS.BUSY ||
            (isActionClicked && terminalStatus?.[terminalId] === undefined)
          : isActionClicked);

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
    !isCollapsed || isTerminalBusy || (!!dangerousCommand && !isCompleted);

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
        name={getToolLabel(TOOL_REGISTRY.runCommand.id)}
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

          {/* 2. Dangerous Command Warning & Actions (Inserted below Terminal) */}
          {dangerousCommand && !isCompleted && (
            <div
              style={{
                marginTop: "8px",
                padding: "8px 10px",
                backgroundColor:
                  "color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 5%, transparent)",
                border:
                  "1px solid color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 22%, transparent)",
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px 12px",
              }}
            >
              {/* Icon + message */}
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                  flex: "1 1 200px",
                  minWidth: 0,
                }}
              >
                <ShieldAlert
                  size={14}
                  strokeWidth={2}
                  style={{
                    color: "var(--vscode-editorWarning-foreground, #e3b341)",
                    flexShrink: 0,
                    marginTop: "1px",
                  }}
                />
                <span
                  style={{
                    fontSize: "11px",
                    lineHeight: 1.5,
                    color: "var(--vscode-foreground)",
                    opacity: 0.85,
                  }}
                >
                  Review this command carefully before running it.
                </span>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", gap: "6px", marginLeft: "auto" }}>
                {/* Cancel: ghost button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancelDangerousCommand?.(dangerousCommand.actionId);
                  }}
                  style={{
                    background: "transparent",
                    color: "var(--vscode-descriptionForeground, #8b8b8b)",
                    border:
                      "1px solid var(--vscode-widget-border, rgba(128,128,128,0.25))",
                    cursor: "pointer",
                    padding: "0 10px",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontWeight: 600,
                    height: "24px",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(128,128,128,0.12)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                  }}
                >
                  Cancel
                </button>

                {/* Accept risk: soft warning-tinted button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onProceedDangerousCommand?.(dangerousCommand.actionId);
                  }}
                  style={{
                    background:
                      "color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 14%, transparent)",
                    color: "var(--vscode-editorWarning-foreground, #e3b341)",
                    border:
                      "1px solid color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 30%, transparent)",
                    cursor: "pointer",
                    padding: "0 10px",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontWeight: 600,
                    height: "24px",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background =
                      "color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 24%, transparent)";
                    e.currentTarget.style.borderColor =
                      "color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 45%, transparent)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background =
                      "color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 14%, transparent)";
                    e.currentTarget.style.borderColor =
                      "color-mix(in srgb, var(--vscode-editorWarning-foreground, #e3b341) 30%, transparent)";
                  }}
                >
                  Accept risk
                </button>
              </div>
            </div>
          )}

          {/* 3. Standard Busy State Controls */}
          {isTerminalBusy && (
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: "4px",
              }}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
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
            </div>
          )}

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
