/**
 * ------------------------------------------------------------------
 * Group Nodes
 * ------------------------------------------------------------------
 * Gom các message liền nhau thành section tool của ChatBody.
 *
 * Main functions:
 * - buildGroupNodes() : Dựng danh sách node theo từng nhóm message
 * ------------------------------------------------------------------
 */

import React from "react";
import { MarkdownRenderer } from "../../blocks/markdown/markdown.renderer";
import { getKnownPaths } from "../../utils/known-paths.util";
import {
  TOOL_REGISTRY,
  getToolDef,
  isPassiveBlock,
} from "../../registries/tool_catalog";
import type { ChatBodyProps } from "../../types/chat/chat-body.types";
import type { buildChatLayout } from "./chat-layout.service";
import type { createMarkdownSplitter } from "./markdown-splitter";
import type { createMessageRenderers } from "./message-renderers";
import MessageBar from "./MessageBar";
import { USER_MESSAGE_HEADER } from "../../utils/user-message.util";
import ToolGroupSection from "./toolgroupsection/ToolGroupSection";

type BarProps = React.ComponentProps<typeof MessageBar>;
type ChatLayout = ReturnType<typeof buildChatLayout>;
type Renderers = ReturnType<typeof createMessageRenderers>;

interface GroupNodesDeps {
  messages: ChatBodyProps["messages"];
  visibleMessages: ChatBodyProps["messages"];
  isProcessing: boolean | undefined;
  messageById: ChatLayout["messageById"];
  previousUserById: ChatLayout["previousUserById"];
  messageToResponseNumber: ChatLayout["messageToResponseNumber"];
  getAnswers: ChatLayout["getAnswers"];
  getTrailingMarkdown: ChatLayout["getTrailingMarkdown"];
  hasLeadingMarkdown: ChatLayout["hasLeadingMarkdown"];
  isIncoming: ChatLayout["isIncoming"];
  handleRetryRequest: (messageId: string) => void;
  onRevertConversation: BarProps["onRevertConversation"];
  conversationId: BarProps["conversationId"];
  canRegenerate: BarProps["canRegenerate"];
  renderOne: Renderers["renderOne"];
  renderQuestionRow: Renderers["renderQuestionRow"];
  renderIncoming: Renderers["renderIncoming"];
  splitByMarkdown: ReturnType<typeof createMarkdownSplitter>;
  showMetadataBar: boolean;
}

export const buildGroupNodes = ({
  messages,
  visibleMessages,
  isProcessing,
  messageById,
  previousUserById,
  messageToResponseNumber,
  getAnswers,
  getTrailingMarkdown,
  hasLeadingMarkdown,
  isIncoming,
  handleRetryRequest,
  onRevertConversation,
  conversationId,
  canRegenerate,
  renderOne,
  renderQuestionRow,
  renderIncoming,
  splitByMarkdown,
  showMetadataBar,
}: GroupNodesDeps) => {
  const leadingDoneByMessage = new Map<string, number>();
  const isAnsweredQuestion = (
    m: ChatBodyProps["messages"][number],
  ): boolean => {
    if (m.role !== "assistant") return false;
    const blocks: any[] = messageById.get(m.id)?.parsed?.contentBlocks ?? [];
    const questions = blocks.filter((b) => b.type === "question");
    return (
      questions.length > 0 &&
      blocks.every((b) => !!getToolDef(b.type)?.sectionRole) &&
      questions.every(
        (b) =>
          b.questions?.length > 0 &&
          b.questions.every((q: any) => getAnswers(m)?.[q.id] !== undefined),
      )
    );
  };
  const isGroupable = (
    message: ChatBodyProps["messages"][number],
    index: number,
  ): boolean => {
    if (message.role !== "assistant") return false;

    if (isAnsweredQuestion(message)) return true;
    if (isProcessing && index === visibleMessages.length - 1) return false;
    const parsed = messageById.get(message.id)?.parsed;
    if (!parsed) return false;

    if (!parsed.actions || parsed.actions.length === 0) return false;
    const blocks: any[] = parsed.contentBlocks ?? [];
    const mixedAnswers = getAnswers(message);
    const hasOpenQuestion = blocks.some(
      (b) =>
        b.type === "question" &&
        b.questions?.length > 0 &&
        !b.questions.every((q: any) => mixedAnswers?.[q.id] !== undefined),
    );
    if (
      blocks.some(
        (b) =>
          !(b.type === "tool" || isPassiveBlock(b.type)) &&
          !(
            b.type === "question" &&
            b.questions?.length > 0 &&
            (hasOpenQuestion ||
              b.questions.every((q: any) => mixedAnswers?.[q.id] !== undefined))
          ),
      )
    )
      return false;
    const firstTool = blocks.findIndex((b) => b.type === "tool");
    const lastTool = blocks.map((b) => b.type).lastIndexOf("tool");
    if (
      blocks.slice(firstTool + 1, lastTool).some((b) => b.type === "markdown")
    )
      return false;
    leadingDoneByMessage.set(message.id, parsed.actions.length);
    return !hasOpenQuestion;
  };

  const nodes: React.ReactNode[] = [];
  let i = 0;
  while (i < visibleMessages.length) {
    // Markdown của message đầu section luôn hiển thị, chỉ tool được collapse
    // tin nhắn đến đứng trước response được gộp vào section của response đó
    let start = i;
    while (start < visibleMessages.length && isIncoming(visibleMessages[start]))
      start++;
    const firstBlocks: any[] =
      messageById.get(visibleMessages[start]?.id)?.parsed?.contentBlocks ?? [];
    const firstToolAt = firstBlocks.findIndex((b) => b.type === "tool");
    const leadMarkdown = firstBlocks
      .slice(0, Math.max(firstToolAt, 0))
      .filter((b) => b.type === "markdown" && b.content?.trim())
      .map((b) => b.content)
      .join("\n\n");
    let end = start;
    while (
      end < visibleMessages.length &&
      isGroupable(visibleMessages[end], end) &&
      // markdown trước tool chỉ được đứng đầu section; markdown sau tool đi xuống tail
      (end === start || !hasLeadingMarkdown(visibleMessages[end].id))
    ) {
      end++;
      const lastInRun = visibleMessages[end - 1];
      while (end < visibleMessages.length && isIncoming(visibleMessages[end]))
        end++;
      if (getTrailingMarkdown(lastInRun.id)) break;
    }
    if (end > start) {
      const runFull = visibleMessages.slice(i, end);
      const run = runFull.filter((m) => m.role === "assistant");
      let tailIdx = end;
      while (
        visibleMessages[tailIdx]?.role === "user" &&
        !visibleMessages[tailIdx].content.includes(USER_MESSAGE_HEADER) &&
        !isIncoming(visibleMessages[tailIdx])
      )
        tailIdx++;
      const tailCandidate = visibleMessages[tailIdx];
      const tailParsed =
        tailCandidate?.role === "assistant" &&
        !(isProcessing && tailIdx === visibleMessages.length - 1) &&
        !tailCandidate.thinking?.trim()
          ? messageById.get(tailCandidate.id)?.parsed
          : undefined;
      const tailBlocks: any[] = tailParsed?.contentBlocks ?? [];
      const tailMessage =
        tailParsed &&
        !(tailParsed.actions?.length > 0) &&
        tailBlocks.some((b) => b.type === "markdown") &&
        tailBlocks.every((b) => isPassiveBlock(b.type))
          ? tailCandidate
          : null;
      const tailMarkdown = tailMessage
        ? tailBlocks
            .filter((b) => b.type === "markdown" && b.content?.trim())
            .map((b) => b.content)
            .join("\n\n")
        : "";
      let afterIdx = tailMessage ? tailIdx + 1 : end;
      const afterIncoming: ChatBodyProps["messages"] = [];
      while (
        afterIdx < visibleMessages.length &&
        isIncoming(visibleMessages[afterIdx])
      ) {
        afterIncoming.push(visibleMessages[afterIdx]);
        afterIdx++;
      }
      const endNumber = messageToResponseNumber.get(
        (tailMessage ?? run[run.length - 1]).id,
      )!;
      const toolTypes = runFull.flatMap((m) =>
        isAnsweredQuestion(m)
          ? [TOOL_REGISTRY.question.id]
          : m.role === "assistant"
            ? [
                ...(messageById
                  .get(m.id)
                  ?.parsed?.actions?.map((a: any) => a.type) ?? []),
                ...((messageById.get(m.id)?.parsed?.contentBlocks ?? []).some(
                  (b: any) => b.type === "question",
                )
                  ? [TOOL_REGISTRY.question.id]
                  : []),
              ]
            : [TOOL_REGISTRY.receiveMessage.id],
      );
      toolTypes.push(
        ...afterIncoming.map(() => TOOL_REGISTRY.receiveMessage.id),
      );
      let reqTokens = 0;
      let resTokens = 0;
      [...run, ...(tailMessage ? [tailMessage] : [])].forEach((m) => {
        const prevUser = previousUserById.get(m.id);
        reqTokens +=
          prevUser?.token_usage ?? prevUser?.usage?.prompt_tokens ?? 0;
        resTokens += m.usage?.completion_tokens ?? m.token_usage ?? 0;
      });
      // ASSUMED: Raw/Revert/Retry của section áp dụng cho response cuối đoạn
      const last = run[run.length - 1];

      const lastNumber = messageToResponseNumber.get(last.id)!;
      nodes.push(
        <ToolGroupSection
          key={`tool-section-${run[0].id}`}
          barProps={{
            range: {
              label:
                run.length > 1 || tailMessage
                  ? `[${messageToResponseNumber.get(run[0].id)}] -> [${endNumber}]`
                  : `[${lastNumber}]`,
              reqTokens,
              resTokens,
            },
            responseNumber: lastNumber,
            message: last,
            previousUserMessage: previousUserById.get(last.id) ?? null,
            onRetryRequest: () => handleRetryRequest(last.id),
            onRevertConversation,
            conversationId,
            canRegenerate,
          }}
          toolTypes={toolTypes}
          tail={
            getTrailingMarkdown(last.id) || tailMarkdown ? (
              <MarkdownRenderer
                knownFilePaths={getKnownPaths(
                  messages,
                  tailMessage?.id ?? last.id,
                )}
                content={[getTrailingMarkdown(last.id), tailMarkdown]
                  .filter(Boolean)
                  .join("\n\n")}
              />
            ) : null
          }
          lead={
            leadMarkdown ? (
              <MarkdownRenderer
                content={leadMarkdown}
                knownFilePaths={getKnownPaths(
                  messages,
                  visibleMessages[start]?.id,
                )}
              />
            ) : null
          }
        >
          {runFull.map((m, k) =>
            isAnsweredQuestion(m)
              ? renderQuestionRow(m, i + k)
              : m.role === "assistant"
                ? renderOne(m, i + k, true)
                : renderIncoming(m),
          )}
          {tailMessage && showMetadataBar && (
            <div>
              <MessageBar
                responseNumber={endNumber}
                message={tailMessage}
                previousUserMessage={
                  previousUserById.get(tailMessage.id) ?? null
                }
                onRetryRequest={() => handleRetryRequest(tailMessage.id)}
                onRevertConversation={onRevertConversation}
                conversationId={conversationId}
                canRegenerate={canRegenerate}
              />
            </div>
          )}
          {afterIncoming.map((m) => renderIncoming(m))}
        </ToolGroupSection>,
      );

      i = afterIdx;
    } else {
      const partialMsg = visibleMessages[i];
      const partialActions: any[] =
        messageById.get(partialMsg.id)?.parsed?.actions ?? [];
      const doneCount = leadingDoneByMessage.get(partialMsg.id) ?? 0;
      const partialHasQuestion = (
        messageById.get(partialMsg.id)?.parsed?.contentBlocks ?? []
      ).some((b: any) => b.type === "question");

      if (
        doneCount > 0 &&
        (doneCount < partialActions.length || partialHasQuestion)
      ) {
        const partialPrevUser = previousUserById.get(partialMsg.id) ?? null;
        const partialNumber = messageToResponseNumber.get(partialMsg.id)!;
        nodes.push(
          <ToolGroupSection
            key={`tool-section-${partialMsg.id}`}
            barProps={{
              range: {
                label: `[${partialNumber}]`,
                reqTokens:
                  partialPrevUser?.token_usage ??
                  partialPrevUser?.usage?.prompt_tokens ??
                  0,
                resTokens:
                  partialMsg.usage?.completion_tokens ??
                  partialMsg.token_usage ??
                  0,
              },
              responseNumber: partialNumber,
              message: partialMsg,
              previousUserMessage: partialPrevUser,
              onRetryRequest: () => handleRetryRequest(partialMsg.id),
              onRevertConversation,
              conversationId,
              canRegenerate,
            }}
            toolTypes={partialActions
              .slice(0, doneCount)
              .map((a: any) => a.type)}
            lead={
              leadMarkdown ? (
                <MarkdownRenderer
                  content={leadMarkdown}
                  knownFilePaths={getKnownPaths(
                    messages,
                    visibleMessages[start]?.id,
                  )}
                />
              ) : null
            }
          >
            {renderOne(partialMsg, i, true, (idx) => idx < doneCount)}
          </ToolGroupSection>,
          renderOne(partialMsg, i, true, (idx) => idx >= doneCount, true),
        );
      } else if (isIncoming(partialMsg)) {
        nodes.push(
          <ToolGroupSection
            key={`tool-section-${partialMsg.id}`}
            toolTypes={[TOOL_REGISTRY.receiveMessage.id]}
          >
            {renderIncoming(partialMsg)}
          </ToolGroupSection>,
        );
      } else {
        nodes.push(splitByMarkdown(partialMsg, i) ?? renderOne(partialMsg, i));
      }
      i++;
    }
  }

  return nodes;
};
