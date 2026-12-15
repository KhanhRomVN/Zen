import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import { useQueuedMessageStore } from '../../stores/queued_message.store';
import { useWorkflowStore } from '../../stores/workflow.store';
import { wrapAgentMessage } from '../workflow/useWorkflowInbox';

export interface SendExtraOptions {
  user_action?: string;
  edit_message_id?: string;
  parent_message_id?: string;
}

interface UseChatSendMessageOptions {
  sendMessage: (...args: any[]) => any;
  currentConversationId: string | null;
  workflowAgentId?: string | null;
  isStoppedRef: MutableRefObject<boolean>;
  scrollToBottomRef: MutableRefObject<(() => void) | null>;
  revertParentMessageIdRef: MutableRefObject<string | null>;
  setIsRestoredRef: MutableRefObject<(value: boolean) => void>;
}

export const useChatSendMessage = ({
  sendMessage,
  currentConversationId,
  workflowAgentId,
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
        extraOptions?.parent_message_id ?? revertParentMessageIdRef.current ?? undefined;
      if (!extraOptions?.parent_message_id) {
        revertParentMessageIdRef.current = null;
        if (parentMsgId && currentConversationId) {
          sessionStorage.removeItem(`zen-revert-parent:${currentConversationId}`);
        }
      } else {
        revertParentMessageIdRef.current = null;
      }
      const queued = useQueuedMessageStore.getState().take(currentConversationId ?? '');
      if (queued) {
        // ASSUMED: request tool-result không bọc user-message nên bọc message hàng đợi; request người dùng thì nối thẳng
        const isToolResult =
          skipFirstRequestLogic || /^(Output:|\[.+?\] Result:)/.test(content.trim());
        content = isToolResult
          ? `${content}\n\n## User Message\n<user-message>\n${queued.text}\n</user-message>`
          : `${content}\n${queued.text}`;
        files = [...(files ?? []), ...queued.files];
      }

      // ASSUMED: request tự động (tool result / question) gom toàn bộ tin trong inbox của agent vào cuối nội dung thay vì gửi request riêng
      if (
        workflowAgentId &&
        (skipFirstRequestLogic || /^(Output:|\[.+?\] Result:)/.test(content.trim()))
      ) {
        const wf = useWorkflowStore.getState();
        const pending = wf.inbox[workflowAgentId] ?? [];
        if (pending.length > 0) {
          pending.forEach(() => wf.shiftInbox(workflowAgentId));
          const wrapped = pending.map((p) => wrapAgentMessage(p.from, p.content)).join('\n\n');
          content = `${content}\n\n${wrapped}`;
        }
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
    [sendMessage, currentConversationId, workflowAgentId],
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
