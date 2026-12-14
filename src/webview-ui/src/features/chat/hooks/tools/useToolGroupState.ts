import React, { useEffect, useState } from "react";
import { extensionService } from "@/shared/platform/extension.service";
import {
  shouldShowFileStats,
  shouldValidateFuzzyMatch,
} from "../../constants/chat.constants";
import type { ToolAction } from "../../processing/parsers/response/response.parser";
import type { Message } from "../../types/message.types";
import { TOOL_REGISTRY } from "@/features/chat/tools/tool.registry";

interface UseToolGroupStateParams {
  toolGroup: { action: ToolAction; index: number }[];
  messageId: string;
  nextUserMessage?: Message;
  conversationId?: string;
  isActiveGroup?: boolean;
  clickedActions: Set<string>;
  onToolClick: unknown;
}

export const useToolGroupState = ({
  toolGroup,
  messageId,
  nextUserMessage,
  conversationId,
  isActiveGroup,
  clickedActions,
  onToolClick,
}: UseToolGroupStateParams) => {
  const [fuzzyStatus, setFuzzyStatus] = React.useState<{
    status: string;
    score?: number;
    startLine?: number;
  } | null>(null);
  const [fileStatsMap, setFileStatsMap] = React.useState<
    Record<string, { lines: number; loading: boolean }>
  >({});
  const [isPreviewing, setIsPreviewing] = React.useState<string | null>(null);
  const [storedOutput, setStoredOutput] = useState<string | null>(null);
  const [collapsedActions, setCollapsedActions] = useState<Set<string>>(
    new Set(),
  );
  const processedActions = React.useRef<Set<string>>(new Set());

  const toggleCollapse = (actionId: string) => {
    setCollapsedActions((prev) => {
      const next = new Set(prev);
      next.has(actionId) ? next.delete(actionId) : next.add(actionId);
      return next;
    });
  };

  const effectCollapsedCountRef = React.useRef(0);
  useEffect(() => {
    effectCollapsedCountRef.current += 1;
    const initialCollapsed = new Set<string>();
    toolGroup.forEach((item, index) => {
      const actionId = `${messageId}-action-${index}`;
      if (item.action.type !== TOOL_REGISTRY.runCommand.id) {
        initialCollapsed.add(actionId);
      }
    });
    setCollapsedActions(initialCollapsed);
  }, [toolGroup, messageId]);

  // Fetch terminal output from history
  const runCommandAction = toolGroup.find(
    (g) => g.action.type === TOOL_REGISTRY.runCommand.id,
  );


  // Validate fuzzy match & fetch file stats
  React.useEffect(() => {
    const cleanups: (() => void)[] = [];

    toolGroup.forEach((item) => {
      const { action, index } = item;

      // Check if tool needs fuzzy match validation
      if (shouldValidateFuzzyMatch(action.type) && action.params.diff) {
        const validationId = `${messageId}-${index}-validate`;
        if (processedActions.current.has(validationId)) return;

        const handleMessage = (event: MessageEvent) => {
          const msg = event.data;
          if (
            msg.command === "validateFuzzyMatchResult" &&
            msg.id === validationId
          ) {
            setFuzzyStatus({
              status: msg.status,
              score: msg.score,
              startLine: msg.startLine,
            });
            extensionService.removeMessageListener( handleMessage);
          }
        };
        extensionService.addMessageListener( handleMessage);
        cleanups.push(() =>
          extensionService.removeMessageListener( handleMessage),
        );
        processedActions.current.add(validationId);
        extensionService.postMessage({
          command: "validateFuzzyMatch",
          path: action.params.path,
          diff: action.params.diff,
          id: validationId,
        });
      }

      // Check if tool needs file stats
      if (
        shouldShowFileStats(action.type) &&
        (action.params.path || action.params.file_path)
      ) {
        const path = action.params.path || action.params.file_path;
        if (fileStatsMap[path]) return;
        const statId = `${messageId}-${index}-stats`;
        if (processedActions.current.has(statId)) return;
        processedActions.current.add(statId);

        const handleStats = (event: MessageEvent) => {
          const msg = event.data;
          if (
            msg.command === "fileStatsResult" &&
            msg.id === statId &&
            msg.path === path
          ) {
            setFileStatsMap((prev) => ({
              ...prev,
              [path]: { lines: msg.lines, loading: false },
            }));
            extensionService.removeMessageListener( handleStats);
          }
        };
        extensionService.addMessageListener( handleStats);
        cleanups.push(() => extensionService.removeMessageListener( handleStats));
        extensionService.postMessage({
          command: "getFileStats",
          path,
          id: statId,
        });
      }
    });

    return () => cleanups.forEach((c) => c());
  }, [
    toolGroup,
    messageId,
    isActiveGroup,
    clickedActions,
    onToolClick,
    fileStatsMap,
  ]);

  return { fileStatsMap };
};
