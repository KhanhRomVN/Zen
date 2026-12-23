/**
 * ------------------------------------------------------------------
 * useConversationMenuActions
 * ------------------------------------------------------------------
 * Các hành động trong menu của một cuộc hội thoại: copy, export và
 * xoá conversation.
 *
 * Main features:
 * - handleCopyAsMarkdown()    : Copy hội thoại dạng Markdown
 * - handleCopyAsJson()        : Copy hội thoại dạng JSON
 * - handleExportAsJson()      : Tải hội thoại về file JSON
 * - handleDeleteConversation(): Xoá conversation qua extension host
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useCallback } from "react";

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface UseConversationMenuActionsOptions {
  messages: any[];
  currentConversationId: string | null;
  conversationTitle: string;
  onBack: () => void;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export const useConversationMenuActions = ({
  messages,
  currentConversationId,
  conversationTitle,
  onBack,
}: UseConversationMenuActionsOptions) => {
  // ── Callbacks ──
  const handleCopyAsMarkdown = useCallback(() => {
    const lines: string[] = [];
    for (const msg of messages) {
      if (msg.uiHidden || msg.isCancelled) continue;
      const role = msg.role === "user" ? "**You**" : "**Assistant**";
      lines.push(`${role}\n\n${msg.content}\n`);
    }
    navigator.clipboard.writeText(lines.join("\n---\n\n")).catch(() => {});
  }, [messages]);

  const handleCopyAsJson = useCallback(() => {
    const data = messages
      .filter((m) => !m.uiHidden && !m.isCancelled)
      .map((m) => ({
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      }));
    navigator.clipboard
      .writeText(JSON.stringify(data, null, 2))
      .catch(() => {});
  }, [messages]);

  const handleExportAsJson = useCallback(() => {
    const data = {
      conversationId: currentConversationId,
      title: conversationTitle,
      exportedAt: new Date().toISOString(),
      messages: messages
        .filter((m) => !m.uiHidden && !m.isCancelled)
        .map((m) => ({
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
        })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `conversation-${conversationTitle || currentConversationId || "export"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [messages, currentConversationId, conversationTitle]);

  const handleDeleteConversation = useCallback(() => {
    if (!currentConversationId) return;
    const hostApi = extensionService;
    if (!hostApi) {
      onBack();
      return;
    }

    const requestId = `delete-conv-${Date.now()}`;
    const targetConvId = currentConversationId;

    const handler = (event: MessageEvent) => {
      const data = event.data;
      if (
        data?.command === "deleteConversationResult" &&
        data?.requestId === requestId
      ) {
        extensionService.removeMessageListener(handler);
        clearTimeout(timeoutId);
        if (data?.success) {
          onBack();
        }
      }
    };

    extensionService.addMessageListener(handler);
    hostApi.postMessage({
      command: "deleteConversation",
      conversationId: targetConvId,
      requestId,
    });

    const timeoutId = setTimeout(() => {
      extensionService.removeMessageListener(handler);
      onBack();
    }, 3000);
  }, [currentConversationId, onBack]);

  return {
    handleCopyAsMarkdown,
    handleCopyAsJson,
    handleExportAsJson,
    handleDeleteConversation,
  };
};