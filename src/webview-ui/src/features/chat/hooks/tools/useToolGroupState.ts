import React from "react";
import { extensionService } from "@/shared/platform/extension.service";
import { shouldShowFileStats } from "../../tools/tool-tag.registry";
import type { ToolAction } from "../../processing/parsers/response/response.parser";

interface UseToolGroupStateParams {
  toolGroup: { action: ToolAction; index: number }[];
  messageId: string;
}

export const useToolGroupState = ({
  toolGroup,
  messageId,
}: UseToolGroupStateParams) => {
  const [fileStatsMap, setFileStatsMap] = React.useState<
    Record<string, { lines: number; loading: boolean }>
  >({});
  const processedActions = React.useRef<Set<string>>(new Set());

  // Fetch file stats
  React.useEffect(() => {
    const cleanups: (() => void)[] = [];

    toolGroup.forEach((item) => {
      const { action, index } = item;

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
  }, [toolGroup, messageId, fileStatsMap]);

  return { fileStatsMap };
};
