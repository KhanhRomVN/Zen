
import { getAllToolTypes } from "../../../../registries/tool_catalog";
import { getToolDef, TOOL_REGISTRY } from "../../../../registries/tool_catalog";
import { parseMarkdown } from "../../../../blocks/markdown/markdown.parser";
import { parseThinking } from "../../../../blocks/thinking/thinking.parser";
import { findClosingTagPosition } from "../../syntax/closing-tag-finder";
import { createToolAction } from "../../tool-calls/tool-action.factory";
import type { ContentBlock } from "../../../../types/tool/renderer.types";
import type {
  ParsedResponse,
  ToolAction,
} from "../../../../types/chat/response.types";


export const parseAIResponseXml = (content: string): ParsedResponse => {
  const result: ParsedResponse = {
    followupQuestion: null,
    followupOptions: null,
    taskName: null,
    actions: [],
    contentBlocks: [],
    displayText: "",
    question: null,
  };

  let remainingContent = content;

  remainingContent = remainingContent.replace(/<\/no_response\s*>/gi, "");
  const { remainingContent: contentAfterThinking, thinkingBlocks } =
    parseThinking(remainingContent);

  remainingContent = contentAfterThinking;

  const isLikelyStreaming =
    remainingContent.trim().length === 0 &&
    content.trim().length > 0 &&
    content.trim().length < 2000 && // Small content, likely incomplete
    !content.includes("</thinking>"); // No closing tag yet

  if (
    remainingContent.trim().length === 0 &&
    content.trim().length > 100 &&
    !isLikelyStreaming
  ) {
    console.warn(
      "[Zen][Parser] ⚠️ All content consumed by thinking extraction!",
      {
        originalLength: content.length,
        thinkingBlocks: thinkingBlocks.length,
      },
    );
  }

  // Auto-generated from Tool Registry - includes all tools plus special tags
  const toolPatterns = [
    ...getAllToolTypes(),
    "file", // Special display tag not in registry
    TOOL_REGISTRY.markdown.id,

    TOOL_REGISTRY.question.id,

    TOOL_REGISTRY.conversationTitle.id,
  ];

  // Fix missing opening bracket for the first tool call due to prefix/prefill stripping.
  // Use only horizontal whitespace (\t, space) — NOT \n — and no 'i' flag to avoid
  // accidentally eating the first character of normal text.
  const toolNamesPattern = toolPatterns.join("|");
  const missingBracketRegex = new RegExp(
    `^([ \t]*(?:•[ \t]*)?)(${toolNamesPattern})>`,
  );
  if (missingBracketRegex.test(remainingContent)) {
    remainingContent = remainingContent.replace(missingBracketRegex, "$1<$2>");
  }

  const findNextTag = (str: string) => {
    let minIndex = -1;
    let bestMatch: any = null;
    let bestTool = "";
    let isClosed = false;

    // 1. Try to find complete (closed) tags first using backtick-aware search
    for (const toolName of toolPatterns) {
      // Find opening tag
      const openTag = `<${toolName}`;
      const openRegex = new RegExp(`<${toolName}(?:\\s+[^>]*)?>`, "i");
      const openMatch = openRegex.exec(str);

      if (!openMatch) continue;

      const openIndex = openMatch.index;
      const openTagFull = openMatch[0];
      const startContentPos = openIndex + openTagFull.length;

      // Check if it's self-closing
      if (openTagFull.trim().endsWith("/>")) {
        // Self-closing tag
        if (minIndex === -1 || openIndex < minIndex) {
          minIndex = openIndex;
          bestMatch = [openTagFull, ""]; // No inner content
          bestTool = toolName;
          isClosed = true;
        }
        continue;
      }

      // Find closing tag using backtick-aware search
      const closingTagPattern = `</${toolName}>`;
      let closingPos = findClosingTagPosition(
        str,
        startContentPos,
        closingTagPattern,
      );

      // Fallback: If backtick-aware search fails, try simple search
      // This helps when content has unbalanced backticks or complex nesting
      if (closingPos === -1) {
        const simpleClosingIndex = str.indexOf(
          closingTagPattern,
          startContentPos,
        );
        if (simpleClosingIndex !== -1) {
          closingPos = simpleClosingIndex;
        }
      }

      if (closingPos !== -1) {
        if (minIndex === -1 || openIndex < minIndex) {
          const innerContent = str.substring(startContentPos, closingPos);
          const fullMatch = str.substring(
            openIndex,
            closingPos + closingTagPattern.length,
          );
          minIndex = openIndex;
          bestMatch = [fullMatch, innerContent];
          bestMatch.index = openIndex;
          bestTool = toolName;
          isClosed = true;
        }
      }
    }

    // 2. If no closed tag found, check for unclosed start tags
    if (minIndex === -1) {
      for (const toolName of toolPatterns) {
        const openRegex = new RegExp(`<${toolName}(?:\\s+[^>]*)?>`, "i");
        const match = openRegex.exec(str);
        if (match) {
          if (minIndex === -1 || match.index < minIndex) {
            minIndex = match.index;
            bestMatch = match;
            bestTool = toolName;
            isClosed = false;
          }
        }
      }
    }

    return { index: minIndex, match: bestMatch, toolName: bestTool, isClosed };
  };

  const pushTextOrCodeBlocks = (baseType: "markdown", content: string) => {

    // Filter function to remove tool result text patterns
    const filterToolResultText = (text: string): string => {
      // Pattern: [tool_name for 'path'] Result: ...
      // This pattern is used for tool execution results sent to LLM, not for UI display
      // FIXED: Support multiline results by matching everything after "Result:" until next tool result or end
      const toolResultPattern =
        /\[[\w_]+(?:\s+for\s+'[^']*')?\]\s+Result:[\s\S]*?(?=\n\[[\w_]+(?:\s+for\s+'[^']*')?\]\s+Result:|$)/g;
      return text.replace(toolResultPattern, "").trim();
    };

    // Code fence giữ nguyên trong markdown, chỉ lọc tool result ở phần ngoài fence
    const filtered = content
      .replace(/```markdown\n([\s\S]*?)```/g, "$1")
      .split(/(```[\s\S]*?```)/)
      .map((part, i) => (i % 2 ? part : filterToolResultText(part)))
      .filter(Boolean)
      .join("\n")
      .trim();

    if (filtered) {
      result.contentBlocks.push({ type: baseType, content: filtered });
    }
  };

  let scanStr = remainingContent;

  while (scanStr.length > 0) {
    const { index, match, toolName, isClosed } = findNextTag(scanStr);

    if (index !== -1 && match) {
      // 1. Everything before the tag is markdown
      const prefix = scanStr.substring(0, index);
      if (prefix.trim().length > 0) {
        pushTextOrCodeBlocks("markdown", prefix);
      }

      // 2. Handle the tag
      const rawXml = match[0];

      if (isClosed) {
        const innerContent = match[1];

        if (toolName === TOOL_REGISTRY.markdown.id) {
          const raw = innerContent || "";
          const questionMatch =
            /<question(?:\s+[^>]*)?>([\s\S]*?)<\/question>/i.exec(raw);
          if (questionMatch) {
            const preText = raw.substring(0, questionMatch.index);
            const questionRaw = questionMatch[0];
            const postText = raw.substring(
              questionMatch.index + questionRaw.length,
            );

            if (preText.trim().length > 0) {
              pushTextOrCodeBlocks("markdown", parseMarkdown(preText));
            }

            const qBlock = TOOL_REGISTRY.question.fromXml(
              questionMatch[1],
              questionRaw,
            );
            if (qBlock) {
              result.contentBlocks.push(qBlock);
              result.question = qBlock;
            }

            if (postText.trim().length > 0) {
              pushTextOrCodeBlocks("markdown", parseMarkdown(postText));
            }
          } else {
            const content = parseMarkdown(raw);
            if (content && content.trim().length > 0) {
              pushTextOrCodeBlocks("markdown", content);
            }
          }
        } else if (toolName === "file") {
          result.contentBlocks.push({
            type: "markdown",
            content: `\`\`\`xml\n${rawXml}\n\`\`\``,
          });
        } else if (getToolDef(toolName)?.fromXml) {
          const block = getToolDef(toolName)!.fromXml!(innerContent || "", rawXml);
          if (block) result.contentBlocks.push(block);
          if (block?.type === TOOL_REGISTRY.question.id) {
            result.question = block;
            if (block.options.length > 0) result.followupOptions = block.options;
          }
        } else {
          // It's a tool - delegate to individual tag parsers
          const actionIndex = result.actions.length;
          let action: ToolAction;

          action =
            createToolAction(toolName, innerContent || "", rawXml) ??
            ({ type: toolName, params: {}, rawXml } as ToolAction);

          result.contentBlocks.push({ type: "tool", action, actionIndex });
          result.actions.push(action); // Populate legacy actions array


        }

        // 3. Advance scanStr
        scanStr = scanStr.substring(index + rawXml.length);
      } else {
        // Treat everything from this point as markdown (will be updated in next chunk)
        if (scanStr.trim()) {
          pushTextOrCodeBlocks("markdown", scanStr);
        }
        break;
      }
    } else {
      // No more tags, but check for partial tag prefix at the very end (e.g., "<tex", "<thinking")
      const partialTagMatch = /<[\/]?[a-zA-Z0-9_]*$/.exec(scanStr);
      if (partialTagMatch) {
        const textBeforePartial = scanStr.substring(0, partialTagMatch.index);
        if (textBeforePartial.trim().length > 0) {
          pushTextOrCodeBlocks("markdown", textBeforePartial);
        }
        // Don't show the partial tag itself - it will be completed in next stream chunk
      } else {
        if (scanStr.trim().length > 0) {
          pushTextOrCodeBlocks("markdown", scanStr);
        }
      }
      break;
    }
  }

  // Generate legacy displayText for fallback
  result.displayText = result.contentBlocks
    .filter((b: any) => b.type === "markdown")
    .map((b: any) => (b as any).content)
    .join("\n\n");

  // --- Restore thinking blocks from placeholders ---
  // Walk contentBlocks and expand any markdown block that contains __THINKING_N__ placeholders.
  const placeholderRegex = /__THINKING_(\d+)__/g;

  const expandedBlocks: ContentBlock[] = [];
  for (const block of result.contentBlocks) {
    if (block.type === "markdown" && placeholderRegex.test(block.content)) {
      // Reset lastIndex after the test() call
      placeholderRegex.lastIndex = 0;
      const parts = block.content.split(/__THINKING_(\d+)__/);
      // split with a capture group alternates: [text, idx, text, idx, ...text]
      for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 0) {
          // text segment
          if (parts[i].trim()) {
            expandedBlocks.push({ type: "markdown", content: parts[i] });
          }
        } else {
          // thinking index
          const thinkingIdx = parseInt(parts[i], 10);
          expandedBlocks.push({
            type: "thinking",
            content: thinkingBlocks[thinkingIdx] ?? "",
          });
        }
      }
    } else {
      expandedBlocks.push(block);
    }
  }

  // Replace contentBlocks with expanded version
  result.contentBlocks = expandedBlocks;

  // ALWAYS log if contentBlocks is empty (potential bug)
  const isPartialTag = /^<[\/]?[a-zA-Z0-9_]*$/.test(content.trim());
  if (
    result.contentBlocks.length === 0 &&
    content.trim().length > 0 &&
    !isPartialTag
  ) {
    console.warn("[Zen][Parser] No contentBlocks generated!", {
      contentLength: content.length,

      thinkingBlocksCount: thinkingBlocks.length,
    });
  }

  // DETECT ONLY-THINKING RESPONSE (fallback mechanism)
  // If response has thinking blocks BUT no other content or tools, mark it
  const hasThinkingBlocks = thinkingBlocks.length > 0;

  // Check if there are non-thinking content blocks or actions
  const nonThinkingBlocks = result.contentBlocks.filter(
    (block) => block.type !== "thinking",
  );
  const hasOtherContent =
    nonThinkingBlocks.length > 0 || result.actions.length > 0;

  if (hasThinkingBlocks && !hasOtherContent && content.trim().length > 100) {
    // Only mark if content is substantial (> 100 chars) to avoid false positives
    result.onlyThinkingDetected = true;
    console.warn("[Zen][Parser] ⚠️ ONLY-THINKING response detected!", {
      thinkingBlocksCount: thinkingBlocks.length,
      contentLength: content.length,
      totalBlocks: result.contentBlocks.length,
      nonThinkingBlocks: nonThinkingBlocks.length,
    });
  }

  return result;
};
