/**
 * ------------------------------------------------------------------
 * useInitialMessage
 * ------------------------------------------------------------------
 * Xử lý tin nhắn khởi tạo khi mở một phiên chat: reset session, áp
 * model/account ban đầu và tự động gửi tin nhắn đầu tiên một lần.
 *
 * Main features:
 * - Reset session khi sessionId thay đổi
 * - Áp model/account từ initialMessageData
 * - Gửi tin nhắn khởi tạo khi API URL đã sẵn sàng, chỉ một lần
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useRef } from "react";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface UseInitialMessageOptions {
  initialMessageData:
    | { content: string; files: any[]; model: any; account: any }
    | null
    | undefined;
  sessionId: number | undefined;
  isApiUrlReady: boolean;
  sendMessage: (...args: any[]) => any;
  onClearInitialData?: () => void;
  resetSession: () => void;
  setCurrentModel: (model: any) => void;
  setCurrentAccount: (account: any) => void;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export const useInitialMessage = ({
  initialMessageData,
  sessionId,
  isApiUrlReady,
  sendMessage,
  onClearInitialData,
  resetSession,
  setCurrentModel,
  setCurrentAccount,
}: UseInitialMessageOptions): void => {
  // ── Refs ──
  const hasProcessedInitial = useRef(false);

  // ── Effects ──
  useEffect(() => {
    hasProcessedInitial.current = false;
    resetSession();
  }, [sessionId, resetSession]);

  useEffect(() => {
    if (initialMessageData?.model) {
      setCurrentModel(initialMessageData.model);
    }
    if (initialMessageData?.account) {
      setCurrentAccount(initialMessageData.account);
    }
  }, [initialMessageData, setCurrentModel, setCurrentAccount]);

  useEffect(() => {
    if (initialMessageData && !hasProcessedInitial.current && isApiUrlReady) {
      hasProcessedInitial.current = true;
      sendMessage(
        initialMessageData.content,
        initialMessageData.files,
        initialMessageData.model ?? null,
        initialMessageData.account ?? null,
        false,
        undefined,
        undefined,
      );
      onClearInitialData?.();
    }
  }, [initialMessageData, sendMessage, onClearInitialData, isApiUrlReady]);
};