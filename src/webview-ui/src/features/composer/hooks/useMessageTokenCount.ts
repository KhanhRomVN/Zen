import * as React from "react";
import { countTokens } from "@/shared/utils/tokenizer.util";
import { combinePromptsForMode } from "@/features/chat/chat.exports";
import type { SystemInfo } from "@/features/chat/chat.exports";
import {
  buildAgentPrompt,
  isWorkflowAgentId,
} from "@/features/chat/prompts/agent-prompts";

type Args = {
  message: string;
  attachedItems?: any[];
  isConversationStarted?: boolean;
  preferredLanguage: any;
  promptLengthMode: any;
  systemPromptMode: any;
  folderPath?: string | null;
  currentModel: any;
  currentModelConfig: any;
  workflowAgentId?: string | null;
};

export const useMessageTokenCount = ({
  message,
  attachedItems,
  isConversationStarted,
  preferredLanguage,
  promptLengthMode,
  systemPromptMode,
  folderPath,
  currentModel,
  currentModelConfig,
  workflowAgentId,
}: Args) => {
    // Calculate token count for message input (including system prompt + text snippets)
    const messageTokenCount = React.useMemo(() => {
      // Count tokens in textarea message
      let totalTokens = countTokens(message);

      // Add tokens from text snippets in attachedItems
      if (attachedItems && attachedItems.length > 0) {
        attachedItems.forEach((item: any) => {
          if (item.type === "text-snippet" && item.content) {
            totalTokens += countTokens(item.content);
          }
        });
      }

      // Add system prompt tokens (only for first message in conversation)
      if (!isConversationStarted) {
        try {
          const systemInfo = {
            os: "Unknown OS",
            ide: "Zen IDE",
            shell: "unknown",
            homeDir: "~",
            cwd: folderPath || ".",
            language: preferredLanguage,
          } as SystemInfo;

          const systemPrompt =
            workflowAgentId && isWorkflowAgentId(workflowAgentId)
              ? buildAgentPrompt(workflowAgentId, {
                  language: preferredLanguage,
                  systemInfo,
                  promptLengthMode: promptLengthMode || "long",
                  toolFormat: "xml",
                  mode: systemPromptMode || "balanced",
                })
              : combinePromptsForMode(
                  {
                    language: preferredLanguage,
                    systemInfo,
                    promptLengthMode,
                  },
                  systemPromptMode,
                );

          totalTokens += countTokens(systemPrompt);
        } catch (e) {
          console.warn(
            "[Composer] Failed to calculate system prompt tokens:",
            e,
          );
        }
      }

      return totalTokens;
    }, [
      message,
      isConversationStarted,
      preferredLanguage,
      promptLengthMode,
      systemPromptMode,
      folderPath,
      workflowAgentId,
      currentModel?.providerId,
      JSON.stringify(
        attachedItems?.map((item: any) => ({
          id: item.id,
          type: item.type,
          contentLength: item.content?.length || 0,
        })),
      ),
    ]);

    // Get max input tokens from model config
    const maxInputTokens = React.useMemo(() => {
      return currentModelConfig?.max_input_tokens || null;
    }, [currentModelConfig]);

    // Check if token limit exceeded
    const isTokenLimitExceeded = React.useMemo(() => {
      return maxInputTokens !== null && messageTokenCount > maxInputTokens;
    }, [messageTokenCount, maxInputTokens]);
    return { messageTokenCount, maxInputTokens, isTokenLimitExceeded };
};