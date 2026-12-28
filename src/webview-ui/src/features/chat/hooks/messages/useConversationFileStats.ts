/**
 * ------------------------------------------------------------------
 * useConversationFileStats
 * ------------------------------------------------------------------
 * Tính thống kê file thay đổi của cuộc hội thoại (số file, dòng thêm,
 * dòng xoá) từ action đã parse của các message assistant.
 *
 * Main features:
 * - Bỏ qua message uiHidden hoặc đã bị huỷ
 * - Trả về totalFiles, totalAdditions, totalDeletions
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { getToolDef } from "../../registries/tool_catalog";
import { useMemo } from "react";

// ── Utils ──
import { getFileMutationToolNames } from "../../registries/tool_catalog";

// ── Types ──
import type { ParsedResponse } from "../../types/chat/response.types";

// ── Types ──
import { Message } from "../../types/chat/message.types";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface FileStats {
  totalFiles: number;
  totalAdditions: number;
  totalDeletions: number;
}

// ─── Hook ───────────────────────────────────────────────────────────────
/**
 * Hook to calculate conversation file statistics
 */
export const useConversationFileStats = (
  messages: (Message & { parsed: ParsedResponse })[],
): FileStats => {
  const conversationFileStats = useMemo(() => {
    const fileChanges = new Map<string, { additions: number; deletions: number }>();
    const mutationTools = new Set<string>(getFileMutationToolNames());

    for (const msg of messages) {
      if (msg.role !== "assistant" || msg.uiHidden || msg.isCancelled) continue;

      for (const action of msg.parsed.actions) {
        if (action.isError || !mutationTools.has(action.type)) continue;
        const filePath = action.params.file_path || action.params.path;
        const change = getToolDef(action.type)?.getFileChange?.(action.params);
        if (!filePath || !change || change.deleted) continue;
        const stats = fileChanges.get(filePath) ?? { additions: 0, deletions: 0 };
        fileChanges.set(filePath, {
          additions: stats.additions + change.additions,
          deletions: stats.deletions + change.deletions,
        });
      }
    }

    const totalFiles = fileChanges.size;
    const totalAdditions = Array.from(fileChanges.values()).reduce(
      (sum, stat) => sum + stat.additions,
      0,
    );
    const totalDeletions = Array.from(fileChanges.values()).reduce(
      (sum, stat) => sum + stat.deletions,
      0,
    );

    return {
      totalFiles,
      totalAdditions,
      totalDeletions,
    };
  }, [messages]);

  return conversationFileStats;
};


