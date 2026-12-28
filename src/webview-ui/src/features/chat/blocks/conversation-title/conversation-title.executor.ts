/**
 * ------------------------------------------------------------------
 * Conversation Title Executor
 * ------------------------------------------------------------------
 * Cập nhật title cho conversation hiện tại qua extension host
 * (setConversationTitle).
 *
 * Main features:
 * - execute() : Gửi title mới và chờ host lưu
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
export class ConversationTitleExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    _options: ExecutorOptions = {},
  ): Promise<string | null> {
    const fail = (msg: string) => `[conversation_title] Result: Error - ${msg}`;
    const title = String(action.params?.title ?? "").trim();
    const conversationId = context.conversationIdRef?.current;

    if (!title) return fail("title is required");
    if (!conversationId) return fail("conversationId missing in context");

    const requestId = `title-${action.actionId}-${Date.now()}`;
    return new Promise((resolve) => {
      context.messageDispatcher.register(
        requestId,
        (msg) => {
          resolve(
            msg.error
              ? fail(msg.error)
              : `[conversation_title] Result: Title updated to "${title}"`,
          );
          return true;
        },
        context.getToolTimeout("conversation_title"),
        () => resolve(fail("Timed out waiting for the extension host")),
      );
      context.extensionService.postMessage({
        command: "setConversationTitle",
        requestId,
        conversationId,
        title,
      });
    });
  }
}