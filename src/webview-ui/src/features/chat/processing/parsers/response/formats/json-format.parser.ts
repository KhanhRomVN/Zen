/**
 * ------------------------------------------------------------------
 * JSON Format Parser
 * ------------------------------------------------------------------
 * Parser cho response ở định dạng JSON: quét các khối ```json hợp lệ
 * (tool call hoặc UI object markdown/code/question), phần text còn lại
 * được coi là markdown.
 *
 * Main functions:
 * - parseAIResponseJson() : Parse response JSON thành ParsedResponse
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { getAllToolTypes } from "../../../../registries/tool_catalog";
import { getToolDef, TOOL_REGISTRY } from "../../../../registries/tool_catalog";
import { parseThinking } from "../../../../blocks/thinking/thinking.parser";
import { createToolAction } from "../../tool-calls/tool-action.factory";
import { escapeXmlText } from "../../../../utils/html_entities_decoder.util";

// ── Types ──
import type { ContentBlock } from "../../../../types/tool/renderer.types";
import type { ParsedResponse, ToolAction } from '../../../../types/chat/response.types';

// ─── Functions ──────────────────────────────────────────────────────────
const paramsToXmlInner = (params: Record<string, any>): string => {
  return Object.entries(params)
    .map(([key, val]) => {
      if (val === null || val === undefined) return "";
      const text = typeof val === "object" ? JSON.stringify(val) : String(val);
      return `<${key}>${escapeXmlText(text)}</${key}>`;
    })
    .join("");
};


const jsonToolToAction = (
  toolName: string,
  params: Record<string, any>,
  rawJson: string,
): ToolAction | null =>
  createToolAction(toolName, paramsToXmlInner(params), rawJson);

/**
 * JSON format parser: scans response for ```json {...} ``` fenced blocks
 * that match the tool call schema { "tool": "...", "params": {...} }.
 * Text between blocks is treated as markdown.
 */
export const parseAIResponseJson = (
  content: string,
  result: ParsedResponse,
): ParsedResponse => {
  // Pre-extract <thinking> blocks (AI may still emit them in JSON mode)
  const { remainingContent: contentAfterThinking, thinkingBlocks } =
    parseThinking(content);

  const scanStr = contentAfterThinking;

  let lastIndex = 0;

  const pushMarkdown = (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    result.contentBlocks.push({ type: "markdown", content: trimmed });
  };

  // Fallback: fence không thành tool/UI hợp lệ → ép sang markdown, không dùng CodeBlock
  const JSON_ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t" };
  const pushFallbackMarkdown = (jsonBody: string) => {
    const head = jsonBody.match(/^\{\s*"type"\s*:\s*"markdown"\s*,\s*"content"\s*:\s*"/);
    const end = jsonBody.lastIndexOf('"');
    if (head && end >= head[0].length) {
      pushMarkdown(
        jsonBody
          .slice(head[0].length, end)
          .replace(/\\(["\\/nrt])/g, (_, c: string) => JSON_ESCAPES[c] ?? c),
      );
      return;
    }
    pushMarkdown("```json\n" + jsonBody + "\n```");
  };

  /**
   * Balanced-fence scanner: find ```json ... ``` blocks while ignoring
   * triple-backtick sequences that appear INSIDE JSON string values.
   * Tracks in-string state (unescaped double-quote toggles) so that content
   * like "cleaned.split('```')" does not prematurely close the fence.
   */
  const findNextJsonFence = (
    fromIdx: number,
  ): {
    openStart: number;
    bodyStart: number;
    bodyEnd: number;
    fenceEnd: number;
  } | null => {
    const OPEN = "```json";
    const openIdx = scanStr.indexOf(OPEN, fromIdx);
    if (openIdx === -1) return null;

    const nlAfterOpen = scanStr.indexOf("\n", openIdx);
    const bodyStart =
      nlAfterOpen !== -1 ? nlAfterOpen + 1 : openIdx + OPEN.length;

    let inString = false;
    let escape = false;
    for (let i = bodyStart; i < scanStr.length; i++) {
      const ch = scanStr[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\") {
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (!inString && ch === "`" && scanStr.startsWith("```", i)) {
        return { openStart: openIdx, bodyStart, bodyEnd: i, fenceEnd: i + 3 };
      }
    }
    return null;
  };

  while (lastIndex < scanStr.length) {
    const fence = findNextJsonFence(lastIndex);
    if (!fence) break;

    // Text before this fence → markdown
    const before = scanStr.slice(lastIndex, fence.openStart);
    pushMarkdown(before);

    const rawJson = scanStr.slice(fence.openStart, fence.fenceEnd);
    const jsonBody = scanStr.slice(fence.bodyStart, fence.bodyEnd).trim();

    // Try to parse as tool call
    let parsed: any = null;
    try {
      parsed = JSON.parse(jsonBody);
    } catch {
      // Not valid JSON — fallback to markdown
      pushFallbackMarkdown(jsonBody);
      lastIndex = fence.fenceEnd;
      continue;
    }

    // ── JSON UI objects: { "type": "markdown" | "code" | "question", ... } ──
    if (
      typeof parsed?.type === "string" &&
      typeof parsed?.tool === "undefined"
    ) {
      const uiType = parsed.type as string;

      // FIX: Check if 'type' is actually a valid tool name (e.g. replace_in_file sent by some providers)
      // If so, treat it as a tool call instead of falling through to unknown UI type handling
      const allTools = getAllToolTypes();
      if (allTools.includes(uiType)) {
        const action = jsonToolToAction(uiType, parsed.params || {}, rawJson);
        if (action) {
          const actionIndex = result.actions.length;
          result.contentBlocks.push({ type: "tool", action, actionIndex });
          result.actions.push(action);
          lastIndex = fence.fenceEnd;
          continue;
        }
      }

      // Tin nhắn cũ còn UI object "code": đổi thành code fence trong markdown
      if (uiType === "code" && typeof parsed.content === "string") {
        pushMarkdown(`\`\`\`${parsed.language ?? "text"}\n${parsed.content}\n\`\`\``);
        lastIndex = fence.fenceEnd;
        continue;
      }

      const block = getToolDef(uiType)?.fromJson?.(parsed);
      if (block !== undefined) {
        if (block) {
          result.contentBlocks.push(block);
          if (block.type === TOOL_REGISTRY.question.id) result.question = block;
        }
        lastIndex = fence.fenceEnd;
        continue;
      }

      // Unknown type key — fallback to markdown
      pushFallbackMarkdown(jsonBody);
      lastIndex = fence.fenceEnd;
      continue;
    }
    // ─────────────────────────────────────────────────────────────────────────

    // Must have { tool: string, params: object }
    if (
      typeof parsed?.tool !== "string" ||
      typeof parsed?.params !== "object" ||
      parsed.params === null
    ) {
      // Generic JSON — fallback to markdown
      pushFallbackMarkdown(jsonBody);
      lastIndex = fence.fenceEnd;
      continue;
    }

    const toolBlock = getToolDef(parsed.tool)?.fromJson?.(parsed.params);
    if (toolBlock !== undefined) {
      if (toolBlock) result.contentBlocks.push(toolBlock);
      lastIndex = fence.fenceEnd;
      continue;
    }

    const action = jsonToolToAction(parsed.tool, parsed.params, rawJson);
    if (!action) {
      // Unknown tool — fallback to markdown
      pushFallbackMarkdown(jsonBody);
      lastIndex = fence.fenceEnd;
      continue;
    }

    const actionIndex = result.actions.length;
    result.contentBlocks.push({ type: "tool", action, actionIndex });
    result.actions.push(action);

    lastIndex = fence.fenceEnd;
  }

  // Remaining text after last block
  const tail = scanStr.slice(lastIndex);
  pushMarkdown(tail);

  // Restore thinking blocks (same logic as XML path)
  const placeholderRegex = /__THINKING_(\d+)__/g;
  const expandedBlocks: ContentBlock[] = [];
  for (const block of result.contentBlocks) {
    if (block.type === "markdown" && placeholderRegex.test(block.content)) {
      placeholderRegex.lastIndex = 0;
      const parts = block.content.split(/__THINKING_(\d+)__/);
      for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 0) {
          if (parts[i].trim())
            expandedBlocks.push({ type: "markdown", content: parts[i] });
        } else {
          const idx = parseInt(parts[i], 10);
          expandedBlocks.push({
            type: "thinking",
            content: thinkingBlocks[idx] ?? "",
          });
        }
      }
    } else {
      expandedBlocks.push(block);
    }
  }
  result.contentBlocks = expandedBlocks;

  result.displayText = result.contentBlocks
    .filter((b: any) => b.type === "markdown")
    .map((b: any) => b.content)
    .join("\n\n");

  return result;
};
// ──────────────────────────────────────────────────────────────────────────────
