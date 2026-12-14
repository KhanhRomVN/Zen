import { useEffect } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { extensionService } from "@/shared/platform/extension.service";
import { TERMINAL_STATUS } from "../../constants/chat.constants";
import type {
  DangerousCommandEntry,
  SingleLineReviewEntry,
  TerminalStatusValue,
  ToolOutputsState,
} from "../../types/tool-execution.types";

interface UseToolHostEventsParams {
  setToolOutputs: Dispatch<SetStateAction<ToolOutputsState>>;
  setTerminalStatus: Dispatch<
    SetStateAction<Record<string, TerminalStatusValue>>
  >;
  setSingleLineReviewActions: Dispatch<
    SetStateAction<Record<string, SingleLineReviewEntry>>
  >;
  setDangerousCommands: Dispatch<
    SetStateAction<Record<string, DangerousCommandEntry>>
  >;
  pendingToolResolvers: MutableRefObject<
    Map<string, (result: string | null) => void>
  >;
  terminalToActionMap: MutableRefObject<Map<string, string>>;
  commandStartTimes: MutableRefObject<Map<string, number>>;
  earlyCommandResults: MutableRefObject<Map<string, any>>;
}

export const useToolHostEvents = ({
  setToolOutputs,
  setTerminalStatus,
  setSingleLineReviewActions,
  setDangerousCommands,
  pendingToolResolvers,
  terminalToActionMap,
  commandStartTimes,
  earlyCommandResults,
}: UseToolHostEventsParams) => {
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const { command, actionId, output, isError } = event.data || {};
      if (command !== "setToolOutput" || !actionId) return;
      setToolOutputs((prev) => ({
        ...prev,
        [actionId]: { output: output ?? "", isError: !!isError },
      }));
    };
    extensionService.addMessageListener( onMessage);
    return () => extensionService.removeMessageListener( onMessage);
  }, []);

  // Listen for tool execution events from extension
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const message = event.data;

      if (message.command === "commandExecuted") {
        if (message.actionId) {
          setToolOutputs((prev) => {
            const existing = prev[message.actionId];
            let finalOutput = message.output || "";
            if (
              existing?.output &&
              existing.output.length > finalOutput.length
            ) {
              finalOutput = existing.output;
            }
            return {
              ...prev,
              [message.actionId]: {
                output: finalOutput,
                isError: !!message.error,
                terminalId: message.terminalId,
                done: true,
              },
            };
          });

          if (pendingToolResolvers.current.has(message.actionId)) {
            const resolver = pendingToolResolvers.current.get(
              message.actionId,
            )!;
            if (message.terminalId) {
              terminalToActionMap.current.delete(message.terminalId);
              extensionService.postMessage({
                command: "closeTerminal",
                terminalId: message.terminalId,
              });
            }
            commandStartTimes.current.delete(message.actionId);
            const cmdText =
              message.commandText || message.commandTextRaw || "command";
            const outputContent = (message.output || "").trim();
            const resultMsg = message.error
              ? `Output: [run_command for '${cmdText}'] Error - ${message.error}\n\`\`\`\n${outputContent}\n\`\`\``
              : `Output: [run_command for '${cmdText}']\n\`\`\`\n${outputContent}\n\`\`\``;
            resolver(resultMsg);
            pendingToolResolvers.current.delete(message.actionId);
          } else {
            earlyCommandResults.current.set(message.actionId, message);
          }
        }
      } else if (message.command === "terminalOutput") {
        const actionId = terminalToActionMap.current.get(message.terminalId);
        if (actionId) {
          setToolOutputs((prev) => {
            const existing = prev[actionId] || { output: "", isError: false };
            return {
              ...prev,
              [actionId]: {
                ...existing,
                output: existing.output + message.data,
                terminalId: message.terminalId,
              },
            };
          });
        }
      } else if (message.command === "terminalStatusChanged") {
        setTerminalStatus((prev) => ({
          ...prev,
          [message.terminalId]:
            message.status as (typeof TERMINAL_STATUS)[keyof typeof TERMINAL_STATUS],
        }));
      } else if (message.command === "restoreSingleLineReviewActions") {
        if (message.actions && Object.keys(message.actions).length > 0) {
          setSingleLineReviewActions(message.actions);
        }
      } else if (message.command === "runCommandResult") {
        if (message.terminalId && message.actionId) {
          terminalToActionMap.current.set(message.terminalId, message.actionId);
          setToolOutputs((prev) => ({
            ...prev,
            [message.actionId]: {
              ...(prev[message.actionId] || { output: "", isError: false }),
              terminalId: message.terminalId,
            },
          }));
          setTerminalStatus((prev) => ({
            ...prev,
            [message.terminalId]: TERMINAL_STATUS.BUSY,
          }));
        }
      } else if (message.command === "dangerousCommandDetected") {
        // Lệnh nguy hiểm được phát hiện — hiển thị cảnh báo + Cancel/Proceed
        if (message.actionId) {
          const newEntry = {
            actionId: message.actionId,
            commandText: message.commandText,
            folderPath: message.folderPath,
            reason: message.reason,
          };

          setDangerousCommands((prev) => {
            const nextState = { ...prev, [message.actionId]: newEntry };
            return nextState;
          });
        }
      }
    };

    extensionService.addMessageListener( handleMessage);
    return () => extensionService.removeMessageListener( handleMessage);
  }, []);
};
