/**
 * ------------------------------------------------------------------
 * useFileStats
 * ------------------------------------------------------------------
 * Tính thống kê file thay đổi của cuộc hội thoại (số file, dòng thêm,
 * dòng xoá) bằng cách quét các message assistant, theo kiểu tăng dần.
 *
 * Main features:
 * - Chỉ quét message mới khi danh sách chỉ tăng thêm
 * - Quét lại toàn bộ khi message bị sửa hoặc tool logic đổi phiên bản
 * - Trả về totalFiles, totalAdditions, totalDeletions
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useMemo, useRef } from "react";

// ── Utils ──
import { getToolLogic, useToolLogicVersion } from "../../tools/tool-logic";
import { getFileMutationToolNames } from "../../tools/tool.registry";
import { parseAIResponse } from "../../processing/parsers/response/response.parser";

// ── Types ──
import type { ToolAction } from "../../types/chat/response.types";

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
 * Hook to calculate conversation file statistics with incremental computation
 */
export const useFileStats = (messages: Message[]): FileStats => {
  const logicVersion = useToolLogicVersion();
  const actionsCacheRef = useRef(new WeakMap<Message, ToolAction[]>());

  const conversationFileStats = useMemo(() => {
    const fileChanges = new Map<string, { additions: number; deletions: number }>();
    const mutationTools = new Set<string>(getFileMutationToolNames());

    for (const msg of messages) {
      if (msg.role !== "assistant" || !msg.content) continue;

      let actions = actionsCacheRef.current.get(msg);
      if (!actions) {
        actions = parseActions(msg.content);
        actionsCacheRef.current.set(msg, actions);
      }

      for (const action of actions) {
        if (action.isError || !mutationTools.has(action.type)) continue;
        const filePath = action.params.file_path || action.params.path;
        const change = getToolLogic(action.type)?.getFileChange?.(action.params);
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
  }, [messages, logicVersion]);

  return conversationFileStats;
};

// ASSUMED: the message does not record its tool format, so try JSON first then XML
function parseActions(content: string): ToolAction[] {
  const jsonActions = parseAIResponse(content, "json").actions;
  return jsonActions.length > 0 ? jsonActions : parseAIResponse(content, "xml").actions;
}
