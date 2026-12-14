import { useCallback, useState } from "react";
import { useFileHandling } from "@/shared/files/useFileHandling";

interface UseChatAttachmentsOptions {
  accountId: string | undefined;
  modelId: string | undefined;
  folderPath: string | null;
}

export const useChatAttachments = ({
  accountId,
  modelId,
  folderPath,
}: UseChatAttachmentsOptions) => {
  const [attachedItems, setAttachedItems] = useState<any[]>([]);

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