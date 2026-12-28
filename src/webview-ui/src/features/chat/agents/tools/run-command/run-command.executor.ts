/**
 * ------------------------------------------------------------------
 * Run Command Executor
 * ------------------------------------------------------------------
 * Thực thi tool run_command: gửi lệnh tới extension và chờ tiến trình
 * kết thúc hoặc người dùng bấm kết thúc.
 *
 * Main features:
 * - execute() : Gửi runCommand, xử lý kết quả đến sớm và đăng ký resolver
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import {
  ExecutableToolAction,
  ExecutorContext,

  ToolExecutor,
} from "../../../types/tool/executor.types";

const RUN_COMMAND_WATCHDOG_MS = 15 * 60 * 1000;

// ─── Class ──────────────────────────────────────────────────────────────
export class RunCommandExecutor implements ToolExecutor {
  private pendingToolResolvers: Map<string, (result: string | null) => void>;
  private commandStartTimes: Map<string, number>;
  private earlyCommandResults: Map<string, any>;

  constructor(
    pendingToolResolvers: Map<string, (result: string | null) => void>,
    commandStartTimes: Map<string, number>,
    earlyCommandResults: Map<string, any>,
  ) {
    this.pendingToolResolvers = pendingToolResolvers;
    this.commandStartTimes = commandStartTimes;
    this.earlyCommandResults = earlyCommandResults;
  }

  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
  
  ): Promise<string | null> {
    const { extensionService } = context;

    return new Promise((resolve) => {
      const actionId = action.actionId;
      this.commandStartTimes.set(actionId, Date.now());

      extensionService.postMessage({
        command: "runCommand",
        commandText: action.params.command,
        folderPath: action.params.folder_path || action.params.cwd,
        actionId: actionId,
      });

      // Check if commandExecuted already arrived (race condition)
      if (this.earlyCommandResults.has(actionId)) {
        const msg = this.earlyCommandResults.get(actionId)!;
        this.earlyCommandResults.delete(actionId);
        const cmdText = msg.commandText || action.params.command || "command";
        const outputContent = (msg.output || "").trim();
        resolve(
          msg.error
            ? `Output: [run_command for '${cmdText}'] Error - ${msg.error}\n\`\`\`\n${outputContent}\n\`\`\``
            : `Output: [run_command for '${cmdText}']\n\`\`\`\n${outputContent}\n\`\`\``,
        );
        return;
      }

      // ASSUMED: ngưỡng 15 phút; lệnh không bị kill, chỉ ngừng chờ để vòng agent không treo
      const watchdog = setTimeout(() => {
        this.pendingToolResolvers.delete(actionId);
        console.warn("[RunCommand] watchdog expired", { actionId });
        resolve(
          `Output: [run_command for '${action.params.command}'] No completion signal after 15 minutes. Output is partial or unavailable; the command may still be running.`,
        );
      }, RUN_COMMAND_WATCHDOG_MS);

      // Only resolve when process finishes naturally or user clicks "Kết thúc"
      this.pendingToolResolvers.set(actionId, (result) => {
        clearTimeout(watchdog);
        resolve(result);
      });
    });
  }
}
