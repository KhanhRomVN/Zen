/**
 * ------------------------------------------------------------------
 * Markdown Splitter
 * ------------------------------------------------------------------
 * Tách một response thành nhiều section theo đoạn markdown xen giữa tool.
 *
 * Main functions:
 * - createMarkdownSplitter() : Tạo hàm splitByMarkdown cho ChatBody
 * ------------------------------------------------------------------
 */

import React from "react";
import { MarkdownRenderer } from "../../blocks/markdown/markdown.renderer";
import { getKnownPaths } from "../../utils/known-paths.util";
import { isPassiveBlock } from "../../registries/tool_catalog";
import type { ChatBodyProps } from "../../types/chat/chat-body.types";
import type { buildChatLayout } from "./chat-layout.service";
import type { createMessageRenderers } from "./message-renderers";
import MessageBar from "./MessageBar";
import ToolGroupSection from "./toolgroupsection/ToolGroupSection";

type BarProps = React.ComponentProps<typeof MessageBar>;
type ChatLayout = ReturnType<typeof buildChatLayout>;

interface MarkdownSplitterDeps {
  messages: ChatBodyProps["messages"];
  visibleMessages: ChatBodyProps["messages"];
  isProcessing: boolean | undefined;
  messageById: ChatLayout["messageById"];
  previousUserById: ChatLayout["previousUserById"];
  messageToResponseNumber: ChatLayout["messageToResponseNumber"];
  handleRetryRequest: (messageId: string) => void;
  onRevertConversation: BarProps["onRevertConversation"];
  conversationId: BarProps["conversationId"];
  canRegenerate: BarProps["canRegenerate"];
  renderOne: ReturnType<typeof createMessageRenderers>["renderOne"];
}

export const createMarkdownSplitter = ({
  messages,
  visibleMessages,
  isProcessing,
  messageById,
  previousUserById,
  messageToResponseNumber,
  handleRetryRequest,
  onRevertConversation,
  conversationId,
  canRegenerate,
  renderOne,
}: MarkdownSplitterDeps) => {
  const splitByMarkdown = (
    m: ChatBodyProps["messages"][number],
    index: number,
  ): React.ReactNode[] | null => {
    if (m.role !== "assistant") return null;
    if (isProcessing && index === visibleMessages.length - 1) return null;
    const parsed = messageById.get(m.id)?.parsed;
    if (!parsed?.actions?.length) return null;
    const blocks: any[] = parsed.contentBlocks ?? [];
    if (blocks.some((b) => !(b.type === "tool" || isPassiveBlock(b.type))))
      return null;

    const segments: { text: string[]; tools: any[] }[] = [];
    let text: string[] = [];
    blocks.forEach((b) => {
      if (b.type === "markdown" && b.content.trim()) text.push(b.content);
      if (b.type !== "tool") return;
      if (text.length || !segments.length) {
        segments.push({ text, tools: [] });
        text = [];
      }
      segments[segments.length - 1].tools.push(b);
    });
    if (segments.length < 2) return null;

    const prevUser = previousUserById.get(m.id) ?? null;
    const number = messageToResponseNumber.get(m.id)!;
    return segments.map((segment, k) => {
      const indexes = new Set(segment.tools.map((b) => b.actionIndex));
      return (
        <ToolGroupSection
          key={`tool-section-${m.id}-${k}`}
          barProps={
            k === 0
              ? {
                  range: {
                    label: `[${number}]`,
                    reqTokens:
                      prevUser?.token_usage ??
                      prevUser?.usage?.prompt_tokens ??
                      0,
                    resTokens: m.usage?.completion_tokens ?? m.token_usage ?? 0,
                  },
                  responseNumber: number,
                  message: m,
                  previousUserMessage: prevUser,
                  onRetryRequest: () => handleRetryRequest(m.id),
                  onRevertConversation,
                  conversationId,
                  canRegenerate,
                }
              : undefined
          }
          toolTypes={segment.tools.map(
            (b) => parsed.actions[b.actionIndex]?.type,
          )}
          lead={
            segment.text.length ? (
              <MarkdownRenderer
                content={segment.text.join("\n\n")}
                knownFilePaths={getKnownPaths(messages, m.id)}
              />
            ) : null
          }
          tail={
            k === segments.length - 1 && text.length ? (
              <MarkdownRenderer
                content={text.join("\n\n")}
                knownFilePaths={getKnownPaths(messages, m.id)}
              />
            ) : null
          }
        >
          {renderOne(m, index, true, (idx) => indexes.has(idx), k > 0)}
        </ToolGroupSection>
      );
    });
  };

  return splitByMarkdown;
};
