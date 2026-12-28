/**
 * ------------------------------------------------------------------
 * Executor Request
 * ------------------------------------------------------------------
 * Khung chung cho executor: gửi yêu cầu tới extension và chờ phản hồi
 * hoặc timeout.
 *
 * Main features:
 * - requestAndAwait() : Tạo requestId, đăng ký handler, gửi message
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import { ExecutorContext } from "../types/tool/executor.types";

// ─── Types ──────────────────────────────────────────────────────────────
interface RequestOptions {
  actionType: string;
  idPrefix: string;
  timeoutHint: string;
  buildMessage: (requestId: string) => Record<string, unknown>;
  onMessage: (msg: any, requestId: string) => string;
  onTimeout: (error: string, requestId: string) => string;
}

// ─── Functions ──────────────────────────────────────────────────────────
export const requestAndAwait = (
  context: ExecutorContext,
  options: RequestOptions,
): Promise<string> =>
  new Promise((resolve) => {
    const requestId = `${options.idPrefix}-${Date.now()}-${Math.random()}`;
    const timeout = context.getToolTimeout(options.actionType);

    context.messageDispatcher.register(
      requestId,
      (msg) => resolve(options.onMessage(msg, requestId)),
      timeout,
      () =>
        resolve(
          options.onTimeout(
            `Operation timed out after ${timeout / 1000}s. ${options.timeoutHint}`,
            requestId,
          ),
        ),
    );
    context.extensionService.postMessage(
      options.buildMessage(requestId) as any,
    );
  });