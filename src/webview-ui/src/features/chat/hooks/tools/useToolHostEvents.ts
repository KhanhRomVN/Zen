/**
 * ------------------------------------------------------------------
 * useToolHostEvents
 * ------------------------------------------------------------------
 * Lắng nghe các event thực thi tool từ extension host và cập nhật
 * state tương ứng: output tool, trạng thái terminal, review từng dòng
 * và cảnh báo lệnh nguy hiểm.
 *
 * Main features:
 * - setToolOutput                : Ghi output tool do host gửi
 * - commandExecuted / terminalOutput : Cập nhật output và resolve lệnh


 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Utils ──
import {
  userFinishedActions,
  USER_FINISHED_NOTE,
} from "../../tools/run-command/user-finished";

import { isMcpActionId } from "../../mcp/mcp-action-id";

// ── Types ──
import type { ToolOutputs } from "../../types/tool/tool_outputs.types";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface UseToolHostEventsParams {
  setToolOutputs: Dispatch<SetStateAction<ToolOutputs>>;


  pendingToolResolvers: MutableRefObject<
    Map<string, (result: string | null) => void>
  >;
  terminalToActionMap: MutableRefObject<Map<string, string>>;
  commandStartTimes: MutableRefObject<Map<string, number>>;
  earlyCommandResults: MutableRefObject<Map<string, any>>;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export const useToolHostEvents = ({
  setToolOutputs,
  pendingToolResolvers,
  terminalToActionMap,
  commandStartTimes,
  earlyCommandResults,
}: UseToolHostEventsParams) => {
  // ── Effects ──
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
      if (isMcpActionId(message?.actionId)) return;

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
            const finishNote = userFinishedActions.delete(message.actionId)
              ? USER_FINISHED_NOTE
              : "";
            const resultMsg = message.error
              ? `Output: [run_command for '${cmdText}'] Error - ${message.error}${finishNote}\n\`\`\`\n${outputContent}\n\`\`\``
              : `Output: [run_command for '${cmdText}']${finishNote}\n\`\`\`\n${outputContent}\n\`\`\``;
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

        }
            }
    };

    extensionService.addMessageListener( handleMessage);
    return () => extensionService.removeMessageListener( handleMessage);
  }, []);
};
