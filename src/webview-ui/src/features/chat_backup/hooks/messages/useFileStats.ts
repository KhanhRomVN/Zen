import { useMemo, useRef } from "react";
import { Message } from "../../types/message.types";
import { getAllToolLogic, useToolLogicVersion } from "../../tools/tool-logic";

interface FileStats {
  totalFiles: number;
  totalAdditions: number;
  totalDeletions: number;
}

/**
 * Hook to calculate conversation file statistics with incremental computation
 */
export const useFileStats = (messages: Message[]): FileStats => {
  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  //   Track last computed file stats for incremental updates
  const lastFileStatsLengthRef = useRef(0);
  const lastFileStatsMapRef = useRef<
    Map<string, { additions: number; deletions: number }>
  >(new Map());

  const logicVersion = useToolLogicVersion();
  const lastLogicVersionRef = useRef(-1);

  const conversationFileStats = useMemo(() => {
    // PERF OPTIMIZATION: Incremental computation - only scan new messages
    const canUseIncremental =
      messages.length >= lastFileStatsLengthRef.current &&
      lastLogicVersionRef.current === logicVersion;

    let fileChanges: Map<string, { additions: number; deletions: number }>;

    if (canUseIncremental && lastFileStatsLengthRef.current > 0) {
      // Start from previous map and scan only new messages
      fileChanges = new Map(lastFileStatsMapRef.current);

      const newMessages = messages.slice(lastFileStatsLengthRef.current);

      scanMessagesForFileChanges(newMessages, fileChanges);
    } else {
      // Full scan (messages were edited or first render)
      fileChanges = new Map();

      scanMessagesForFileChanges(messages, fileChanges);
    }

    // Cache map for next incremental update
    lastFileStatsLengthRef.current = messages.length;
    lastLogicVersionRef.current = logicVersion;
    lastFileStatsMapRef.current = fileChanges;

    const totalFiles = fileChanges.size;
    const totalAdditions = Array.from(fileChanges.values()).reduce(
      (sum, stat) => sum + stat.additions,
      0,
    );
    const totalDeletions = Array.from(fileChanges.values()).reduce(
      (sum, stat) => sum + stat.deletions,
      0,
    );

    return {
      totalFiles,
      totalAdditions,
      totalDeletions,
    };
  }, [messages, logicVersion]);

  return conversationFileStats;
};

/**
 * Helper function to scan messages for file changes
 */
function scanMessagesForFileChanges(
  messagesToScan: Message[],
  fileChanges: Map<string, { additions: number; deletions: number }>,
) {
  messagesToScan.forEach((msg) => {
    if (msg.role === "assistant" && msg.content) {
      for (const logic of getAllToolLogic()) {
        logic.scanXmlFileChanges?.(msg.content, fileChanges);
      }
    }
  });
}
