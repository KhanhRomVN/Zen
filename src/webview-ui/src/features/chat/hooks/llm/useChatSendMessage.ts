import { useCallback } from "react";
import type { MutableRefObject } from "react";

export interface SendExtraOptions {
  user_action?: string;
  edit_message_id?: string;
  parent_message_id?: string;
}

interface UseChatSendMessageOptions {
  sendMessage: (...args: any[]) => any;
  currentConversationId: string | null;
  isStoppedRef: MutableRefObject<boolean>;
  scrollToBottomRef: MutableRefObject<(() => void) | null>;
  revertParentMessageIdRef: MutableRefObject<string | null>;
  setIsRestoredRef: MutableRefObject<(value: boolean) => void>;
}

export const useChatSendMessage = ({
  sendMessage,
  currentConversationId,
  isStoppedRef,
  scrollToBottomRef,
  revertParentMessageIdRef,
  setIsRestoredRef,
}: UseChatSendMessageOptions) => {
  const wrappedSendMessage = useCallback(
    async (
      content: string,
      files?: any[],
      model?: any,
      account?: any,
      skipFirstRequestLogic?: boolean,
      actionIds?: string[],
      uiHidden?: boolean,
      extraOptions?: SendExtraOptions,
    ) => {
      if (!skipFirstRequestLogic) {
        isStoppedRef.current = false;
      }
      setIsRestoredRef.current(false);

      if (scrollToBottomRef.current) {
        scrollToBottomRef.current();
      }

      const parentMsgId =
        extraOptions?.parent_message_id ??
        revertParentMessageIdRef.current ??
        undefined;
      if (!extraOptions?.parent_message_id) {
        revertParentMessageIdRef.current = null;
        if (parentMsgId && currentConversationId) {
          sessionStorage.removeItem(
            `zen-revert-parent:${currentConversationId}`,
          );
        }
      } else {
        revertParentMessageIdRef.current = null;
      }
      return sendMessage(
        content,
        files,
        model,
        account,
        skipFirstRequestLogic,
        actionIds,
        uiHidden,
        parentMsgId,
        extraOptions,
      );
    },
    [sendMessage, currentConversationId],
  );

  const memoizedWrappedSendMessage = useCallback(
    (
      c: string,
      f?: any,
      m?: any,
      a?: any,
      skip?: boolean,
      ids?: string[],
      hidden?: boolean,
      extraOptions?: SendExtraOptions,
    ) => {
      wrappedSendMessage(c, f, m, a, skip, ids, hidden, extraOptions);
    },
    [wrappedSendMessage],
  );

  return { wrappedSendMessage, memoizedWrappedSendMessage };
};