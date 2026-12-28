import { isOrchestratorAgent } from "@/features/chat/agents/agent.registry";
/**
 * ------------------------------------------------------------------
 * useConversationHistory
 * ------------------------------------------------------------------
 * Custom hook quản lý lịch sử hội thoại — fetch, tìm kiếm, sắp xếp và xóa.

 * Main features:
 * - Load danh sách hội thoại từ extension
 * - Tìm kiếm theo tiêu đề/preview, sắp xếp theo thời gian
 * - Lắng nghe message event để cập nhật UI khi xóa
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { ORCHESTRATOR_AGENT } from "@/features/chat/agents/agent.registry";
import { useState, useEffect, useCallback, useMemo } from "react";

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Types ──
import { ConversationItem } from "../types/conversation_history.types";

// ─── Hook ───────────────────────────────────────────────────────────────
export const useConversationHistory = (isOpen: boolean) => {
  // ── State ──
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSort, setSelectedSort] = useState<"recent" | "oldest">(
    "recent",
  );

  // ── Derived ──
  const filteredConversations = useMemo(() => {
    const normalizedQuery = (searchQuery || "").toLowerCase();
    return conversations
      .filter((item) => {
        if (!item) return false;
        // ASSUMED: chỉ ẩn conversation của sub-agent (workflowAgentId có giá trị và khác orchestrator)
        if (
          item.workflowAgentId &&
          !isOrchestratorAgent(item.workflowAgentId)
        )
          return false;
        // ASSUMED: ẩn conversation không có modelId (không có badge model ở HistoryCard)
        if (!item.modelId) return false;
        const title = (item.title || "").toLowerCase();
        const preview = (item.preview || "").toLowerCase();
        return (
          title.includes(normalizedQuery) || preview.includes(normalizedQuery)
        );
      })
      .sort((a, b) => {
        const timeA = new Date(
          a.lastModified || a.timestamp || a.createdAt || 0,
        ).getTime();
        const timeB = new Date(
          b.lastModified || b.timestamp || b.createdAt || 0,
        ).getTime();
        if (selectedSort === "recent") {
          return timeB - timeA;
        } else {
          return timeA - timeB;
        }
      });
  }, [conversations, searchQuery, selectedSort]);

  // ── Callbacks ──
  const loadHistory = useCallback(() => {
    setIsLoading(true);
    const requestId = `hist-${Date.now()}`;
    extensionService.postMessage({
      command: "getHistory",
      requestId: requestId,
    });

    // Safety timeout
    const timeout = setTimeout(() => {
      setIsLoading(false);
    }, 10000);

    return () => clearTimeout(timeout);
  }, []);

  const deleteConversation = useCallback((id: string) => {
    extensionService.postMessage({
      command: "deleteConversation",
      conversationId: id,
    });
  }, []);

  const clearAllHistory = useCallback(() => {
    extensionService.postMessage({
      command: "deleteAllConversations",
    });
  }, []);

  // ── Effects ──
  useEffect(() => {
    if (isOpen) {
      loadHistory();
    }
  }, [isOpen, loadHistory]);

  useEffect(() => {
    const disposers = [
      extensionService.onEvent("historyResult", (message) => {
        if (message.history) {
          setConversations(message.history);
        }
        setIsLoading(false);
      }),
      extensionService.onEvent("deleteConversationResult", (message) => {
        if (message.success) {
          setConversations((prev) =>
            prev.filter((c) => c.id !== message.conversationId),
          );
        }
      }),
      extensionService.onEvent("deleteAllConversationsResult", (message) => {
        if (message.success) {
          setConversations([]);
        }
      }),
    ];

    return () => disposers.forEach((dispose) => dispose());
  }, []);

  return {
    conversations: filteredConversations,
    totalCount: conversations.length,
    isLoading,
    searchQuery,
    setSearchQuery,
    selectedSort,
    setSelectedSort,
    deleteConversation,
    clearAllHistory,
    refreshHistory: loadHistory,
  };
};
