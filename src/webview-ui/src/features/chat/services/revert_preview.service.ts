import { extensionService } from "@/shared/platform/extension.service";
import { getFileMutationToolNames } from "../registries/tool_catalog";

// null = host không trả lời kịp, khác với [] (không có file nào bị ảnh hưởng)
export const requestRevertPreview = (
  conversationId: string | undefined,
  messageId: string,
  timeoutMs = 3000,
): Promise<any[] | null> =>
  new Promise((resolve) => {
    const finish = (files: any[] | null) => {
      clearTimeout(timeoutId);
      extensionService.removeMessageListener(handler);
      resolve(files);
    };
    const handler = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data?.command === "revertPreviewResult" && data?.messageId === messageId) {
        finish(Array.isArray(data.files) ? data.files : []);
      }
    };
    const timeoutId = setTimeout(() => finish(null), timeoutMs);
    extensionService.addMessageListener(handler);
    extensionService.postMessage({
      command: "getRevertPreview",
      conversationId,
      messageId,
      fileMutationTools: getFileMutationToolNames(),
    });
  });