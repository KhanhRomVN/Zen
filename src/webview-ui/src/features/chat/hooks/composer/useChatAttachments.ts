/**
 * ------------------------------------------------------------------
 * useChatAttachments
 * ------------------------------------------------------------------
 * Quản lý các item đính kèm (file, folder, snippet) của composer và
 * mở rộng useFileHandling với thao tác thêm/xoá item.
 *
 * Main features:
 * - addAttachedItem()          : Thêm một item đính kèm
 * - handleRemoveAttachedItem() : Xoá item khỏi state và cache file
 * - clearAttachedItems()       : Xoá toàn bộ item đính kèm
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useCallback, useState } from "react";

// ── Hooks ──
import { useFileHandling } from "@/shared/files/useFileHandling";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface UseChatAttachmentsOptions {
  accountId: string | undefined;
  modelId: string | undefined;
  folderPath: string | null;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export const useChatAttachments = ({
  accountId,
  modelId,
  folderPath,
}: UseChatAttachmentsOptions) => {
  // ── State ──
  const [attachedItems, setAttachedItems] = useState<any[]>([]);

  // ── Callbacks ──
  const removeAttachedItem = useCallback((itemId: string) => {
    setAttachedItems((prev) => prev.filter((item) => item.id !== itemId));
  }, []);

  const clearAttachedItems = useCallback(() => {
    setAttachedItems([]);
  }, []);

  const addAttachedItem = useCallback((item: any) => {
    setAttachedItems((prev) => [...prev, item]);
  }, []);

  const fileHandling = useFileHandling({
    accountId,
    modelId,
    folderPath,
    onAddAttachedItem: (item) => {
      addAttachedItem(item);
    },
  });

  const { removeAttachedItemFromCache } = fileHandling;

  const handleRemoveAttachedItem = useCallback(
    (itemId: string) => {
      removeAttachedItem(itemId);
      removeAttachedItemFromCache(itemId);
    },
    [removeAttachedItem, removeAttachedItemFromCache],
  );

  return {
    ...fileHandling,
    attachedItems,
    addAttachedItem,
    clearAttachedItems,
    handleRemoveAttachedItem,
  };
};