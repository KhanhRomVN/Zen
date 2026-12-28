/**
 * ------------------------------------------------------------------
 * Receive Message Executor
 * ------------------------------------------------------------------
 * Executor của tool receive_message. Tool này do workflow gửi tới, agent
 * không được gọi, nên luôn trả về lỗi hướng dẫn dùng send_message.
 *
 * Main features:
 * - execute() : Trả về thông báo lỗi cố định
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type {
  ExecutableToolAction,
  ExecutorContext,
  ExecutorOptions,
  ToolExecutor,
} from "../../types/tool/executor.types";

// ─── Class ──────────────────────────────────────────────────────────────
export class ReceiveMessageExecutor implements ToolExecutor {
  async execute(
    _action: ExecutableToolAction,
    _context: ExecutorContext,
    _options: ExecutorOptions = {},
  ): Promise<string | null> {
    return "[receive_message] Result: Error - receive_message is delivered by the workflow and cannot be called by an agent. Use send_message instead.";
  }
}