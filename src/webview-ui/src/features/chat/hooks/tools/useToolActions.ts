import { isInteractionBlock } from "../../registries/tool_catalog";
import { useState, useEffect, useCallback, useRef } from "react";
import { ToolAction } from "../../types/chat/response.types";
import { Message } from "../../types/chat/message.types";


import { isToolClickable } from "../../registries/tool_catalog";
import { isQuestionFullyAnswered } from "../../blocks/question/question-draft";
import { extensionService } from "@/shared/platform/extension.service";

interface UseToolActionsProps {
  onSendToolRequest?: (
    action: ToolAction | ToolAction[],
    message: Message,
    isAutoTrigger?: boolean,
  ) => void;
  parsedMessages: any[];
  isProcessing?: boolean; // Prevents auto-triggering mid-stream
  isRestored?: boolean;
  conversationId: string | null; // P0-06: Track conversation changes
}

export const useToolActions = ({
  onSendToolRequest,
  parsedMessages,
  isProcessing = false,
  isRestored = false,
  conversationId, // P0-06: Add conversationId to track conversation changes
}: UseToolActionsProps) => {
  const [dispatchedActionIds, setDispatchedActionIds] = useState<Set<string>>(new Set());
  const [failedActions, setFailedActions] = useState<Set<string>>(new Set());
  const [rejectedActions, setRejectedActions] = useState<Set<string>>(
    new Set(),
  );
  const scheduledActionIdsRef = useRef<Set<string>>(new Set());
  const prevConversationIdRef = useRef<string | null>(null);

  // P0-06 FIX: Reset state when conversationId changes
  useEffect(() => {
    if (prevConversationIdRef.current !== null && prevConversationIdRef.current !== conversationId) {
      setDispatchedActionIds(new Set());
      setFailedActions(new Set());
      setRejectedActions(new Set());
      scheduledActionIdsRef.current = new Set();
      loadHistoryPrevLengthRef.current = 0;
    }
    prevConversationIdRef.current = conversationId;
  }, [conversationId]);



  // Load initially clicked actions from message history
  const loadHistoryPrevLengthRef = useRef(0);
  useEffect(() => {
    // Only run when parsedMessages length changes (new message added)
    const currentLength = parsedMessages.length;
    if (currentLength === loadHistoryPrevLengthRef.current) {
      return;
    }
    loadHistoryPrevLengthRef.current = currentLength;

    const historicalClicked = new Set<string>();
    const historicalRejected = new Set<string>();
    parsedMessages.forEach((msg) => {
      if (msg.clickedActions && Array.isArray(msg.clickedActions)) {
        msg.clickedActions.forEach((actionId: string) => {
          historicalClicked.add(actionId);
        });
      }
      if (msg.rejectedActions && Array.isArray(msg.rejectedActions)) {
        msg.rejectedActions.forEach((actionId: string) => {
          historicalRejected.add(actionId);
        });
      }
    });

    if (historicalClicked.size > 0) {
      setDispatchedActionIds((prev) => {
        const hasNew = Array.from(historicalClicked).some(
          (id) => !prev.has(id),
        );
        if (hasNew) {
          const next = new Set(prev);
          historicalClicked.forEach((id) => next.add(id));
          return next;
        }
        return prev;
      });
    }
    if (historicalRejected.size > 0) {
      setRejectedActions((prev) => {
        const hasNew = Array.from(historicalRejected).some(
          (id) => !prev.has(id),
        );
        if (hasNew) {
          const next = new Set(prev);
          historicalRejected.forEach((id) => next.add(id));
          return next;
        }
        return prev;
      });
    }
  }, [parsedMessages]);

  // Listen for message to remove clicked action state
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { command, actionId } = event.data ?? {};
      if (command === "markActionClicked" && actionId) {
        setDispatchedActionIds((prev: Set<string>) => {
          const newSet = new Set(prev);
          newSet.add(actionId);
          scheduledActionIdsRef.current.add(actionId);
          return newSet;
        });
      }

      if (command === "markActionFailed" && actionId) {
        // Mark as clicked AND failed
        setDispatchedActionIds((prev: Set<string>) => {
          const newSet = new Set(prev);
          newSet.add(actionId);
          scheduledActionIdsRef.current.add(actionId);
          return newSet;
        });
        setFailedActions((prev: Set<string>) => new Set(prev).add(actionId));
      }

      if (command === "markActionRejected" && actionId) {
        setRejectedActions((prev: Set<string>) => new Set(prev).add(actionId));
      }
    };

    const disposers = [
      "markActionClicked",
      "markActionFailed",
      "markActionRejected",
    ].map((event) =>
      extensionService.onEvent(event, (data) =>
        handleMessage({ data } as MessageEvent),
      ),
    );
    return () => disposers.forEach((dispose) => dispose());
  }, []);

  const lastSingleClickRef = useRef(new Map<string, number>());

  const handleToolClick = useCallback(
    (
      actionOrActions: ToolAction | ToolAction[],
      message: Message,
      actionIndex: number,
    ) => {
      if (!onSendToolRequest) {
        return;
      }

      const actionIdBase = `${message.id}-action-`;
      const actionId = `${actionIdBase}${actionIndex}`;


      if (Array.isArray(actionOrActions)) {
        // 🔧 FIX: When user clicks on a merged action group, only send the SINGLE action at actionIndex
        // This ensures approval mode requires individual approval for each merged action
        const targetAction = actionOrActions.find(
          (a: any) => (a._index !== undefined ? a._index : 0) === actionIndex,
        );

        if (!targetAction) {
          console.warn(
            `[Zen][handleToolClick] Cannot find action at index ${actionIndex}`,
            {
              actionIndex,
              availableIndices: actionOrActions.map((a: any) => a._index),
              messageId: message.id,
            },
          );
          return;
        }

        const actionId = `${actionIdBase}${actionIndex}`;

        // Skip if already clicked
        if (dispatchedActionIds.has(actionId)) {
          return;
        }

        // Send ONLY this single action, not the entire merged group
        if (isToolClickable(targetAction.type)) {
          const actionToProcess = {
            ...targetAction,
            actionId,
            _index: actionIndex,
          };

          onSendToolRequest(actionToProcess, message, false);
        }
      } else {
        // Handle Single
        const action = actionOrActions;
        const actionId = `${actionIdBase}${actionIndex}`;

        const lastClick = lastSingleClickRef.current.get(actionId) ?? 0;
        if (dispatchedActionIds.has(actionId) || Date.now() - lastClick < 1000) {
          return;
        }

        if (isToolClickable(action.type)) {
          // ASSUMED: chặn double-click trong 1 giây, vẫn cho bấm lại sau đó nếu lần trước thất bại
          lastSingleClickRef.current.set(actionId, Date.now());
          // DON'T mark as clicked here - let handleToolRequest do it
          // This prevents the "already clicked" skip logic from triggering
          // Also attach _index for ChatPanel logic to track completion
          const actionWithId = { ...action, actionId, _index: actionIndex };
          onSendToolRequest(actionWithId, message, false);
        }
      }
    },
    [onSendToolRequest, dispatchedActionIds],
  );

  // Auto-execute tools logic
  const prevParsedLengthRef = useRef(0);

  useEffect(() => {
    // Only run when parsedMessages actually changes (new message or new actions)
    const currentLength = parsedMessages.length;
    const lengthUnchanged = currentLength === prevParsedLengthRef.current;

    if (lengthUnchanged && !isProcessing) {
      // No new messages, skip
      return;
    }
    prevParsedLengthRef.current = currentLength;

    // Early returns to prevent unnecessary processing
    // ALWAYS skip if restored (even if permission mode changed)
    if (isRestored || !onSendToolRequest || parsedMessages.length === 0) {
      return;
    }

    // CRITICAL: Do NOT auto-trigger while the LLM is still streaming.
    // Triggering mid-stream causes the flush logic to parseAIResponse on
    // incomplete content, flushing early and skipping later actions (e.g. SEARCH).
    if (isProcessing) {
      return;
    }

    const lastMessage = parsedMessages[parsedMessages.length - 1];
    if (lastMessage.role !== "assistant") {
      return;
    }
    if (lastMessage.isCancelled) {
      return;
    }
    if (!lastMessage.parsed || !lastMessage.parsed.actions) {
      return;
    }

    const actionsToRun: ToolAction[] = [];
    const contentBlocks = lastMessage.parsed.contentBlocks || [];
    const selectedOption = lastMessage.selectedOption;

    // Collect action IDs to mark as triggered (batch state update at the end)
    const actionsToMarkTriggered: string[] = [];

    lastMessage.parsed.actions.forEach((action: ToolAction, idx: number) => {
      const actionId = `${lastMessage.id}-action-${idx}`;



      // Has it completed running/cancelled?
      if (
        dispatchedActionIds.has(actionId) ||
        failedActions.has(actionId) ||
        scheduledActionIdsRef.current.has(actionId)
      ) {
        return;
      }

      // SEQUENTIAL BLOCK CHECK:
      // Find this action's position in contentBlocks to check for preceding unanswered questions or tools
      const actionBlockIdx = contentBlocks.findIndex(
        (b: any) => b.type === "tool" && b.actionIndex === idx,
      );

      const isBlocked =
        actionBlockIdx !== -1 &&
        contentBlocks.slice(0, actionBlockIdx).some((prevBlock: any) => {
          if (isInteractionBlock(prevBlock.type) && !prevBlock.optional) {
            return !isQuestionFullyAnswered(selectedOption);
          }
          if (prevBlock.type === "tool") {
            const prevActionId = `${lastMessage.id}-action-${prevBlock.actionIndex}`;
            return (
              !dispatchedActionIds.has(prevActionId) &&
              !scheduledActionIdsRef.current.has(prevActionId)
            );
          }
          return false;
        });

      if (isBlocked) {
        return;
      }

      // Collect for batch update
      actionsToMarkTriggered.push(actionId);
      actionsToRun.push({ ...action, actionId, _index: idx } as any);
    });

    // 🔧 BATCH STATE UPDATE: Update all triggered actions at once (after loop)
    if (actionsToMarkTriggered.length > 0) {
      actionsToMarkTriggered.forEach((id) => scheduledActionIdsRef.current.add(id));
      setDispatchedActionIds((prev: Set<string>) => {
        const newSet = new Set(prev);
        actionsToMarkTriggered.forEach((id) => newSet.add(id));
        return newSet;
      });
    }

    if (actionsToRun.length > 0 && onSendToolRequest) {
      onSendToolRequest(actionsToRun as any, lastMessage, true);
    }
  }, [
    parsedMessages,
    onSendToolRequest,
    dispatchedActionIds,
    failedActions,
    isProcessing,
    isRestored,
  ]);

  return {
    dispatchedActionIds,
    handleToolClick,
    failedActions,
    rejectedActions,
  };
};
