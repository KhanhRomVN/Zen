/**
 * ------------------------------------------------------------------
 * Chat Layout Service
 * ------------------------------------------------------------------
 * Tính chỉ mục và thông tin bố cục từ danh sách message.
 *
 * Main functions:
 * - buildChatLayout() : Dựng các map tra cứu và helper cho ChatBody
 * ------------------------------------------------------------------
 */

import { parseQuestionAnswerTag } from "../../blocks/question/question.parser";
import { parseAgentMessage } from "../../utils/agent_message.util";
import type { ChatBodyProps } from "../../types/chat/chat-body.types";

type ChatMessage = ChatBodyProps["messages"][number];

export const buildChatLayout = (messages: ChatBodyProps["messages"]) => {
  // Calculate global response count from ALL messages (not just visible)
  let globalResponseCount = 0;
  const messageToResponseNumber = new Map<string, number>();
  messages.forEach((msg) => {
    if (msg.role === "assistant") {
      globalResponseCount++;
      messageToResponseNumber.set(msg.id, globalResponseCount);
    }
  });

  const messageById = new Map<string, ChatMessage>();
  const previousUserById = new Map<string, ChatMessage>();
  const nextUserById = new Map<string, ChatMessage>();
  const nextAnswersById = new Map<
    string,
    NonNullable<ReturnType<typeof parseQuestionAnswerTag>>
  >();
  let lastUser: ChatMessage | undefined;
  messages.forEach((m) => {
    messageById.set(m.id, m);
    if (lastUser) previousUserById.set(m.id, lastUser);
    if (m.role === "user") lastUser = m;
  });
  let nextUser: ChatMessage | undefined;
  let nextAnswers:
    NonNullable<ReturnType<typeof parseQuestionAnswerTag>> | undefined;
  for (let k = messages.length - 1; k >= 0; k--) {
    const m = messages[k];
    if (nextUser) nextUserById.set(m.id, nextUser);
    if (nextAnswers) nextAnswersById.set(m.id, nextAnswers);
    if (m.role === "user") {
      nextUser = m;
      const tag = parseQuestionAnswerTag(m.content);
      if (tag) nextAnswers = tag;
    }
  }

  const getAnswers = (m: ChatMessage): Record<string, any> | undefined => {
    if (m.role !== "assistant") return undefined;
    if (m.questionAnswers && Object.keys(m.questionAnswers).length > 0)
      return m.questionAnswers;
    return nextAnswersById.get(m.id);
  };
  const getTrailingMarkdown = (messageId: string): string => {
    const blocks: any[] =
      messageById.get(messageId)?.parsed?.contentBlocks ?? [];
    const lastTool = blocks.map((b) => b.type).lastIndexOf("tool");
    return blocks
      .slice(lastTool + 1)
      .filter((b) => b.type === "markdown" && b.content?.trim())
      .map((b) => b.content)
      .join("\n\n");
  };

  const hasLeadingMarkdown = (messageId: string): boolean => {
    const blocks: any[] =
      messageById.get(messageId)?.parsed?.contentBlocks ?? [];
    const firstTool = blocks.findIndex((b) => b.type === "tool");
    return blocks
      .slice(0, Math.max(firstTool, 0))
      .some((b) => b.type === "markdown" && b.content?.trim());
  };

  const isIncoming = (m: ChatMessage): boolean =>
    m.role === "user" && !!parseAgentMessage(m.content);

  return {
    messageToResponseNumber,
    messageById,
    previousUserById,

    nextUserById,
    getAnswers,
    getTrailingMarkdown,
    hasLeadingMarkdown,
    isIncoming,
  };
};
