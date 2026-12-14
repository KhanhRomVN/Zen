import { useEffect, useRef } from "react";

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
  const hasProcessedInitial = useRef(false);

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