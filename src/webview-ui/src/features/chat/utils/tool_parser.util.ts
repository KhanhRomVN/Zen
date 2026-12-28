/**
 * ------------------------------------------------------------------
 * Tool Parser Utils
 * ------------------------------------------------------------------
 * Parse nội dung tag tool thành ToolAction.
 *
 * Main functions:

 * - extractParamValue() : Lấy giá trị một param trong nội dung tag
 * ------------------------------------------------------------------
 */

// Bật log parser: localStorage zen_debug_parser = "true"
export const DEBUG_PARSER =
  typeof window !== "undefined" && window.localStorage?.getItem("zen_debug_parser") === "true";

import { decodeHtmlEntities } from "./html_entities_decoder.util";

/**
 * Params that carry multi-line file content — must NOT be trimmed so that
 * leading/trailing newlines (which are meaningful code lines) are preserved
 * when an SSE stream is split across multiple chunks.
 */
export const CONTENT_PARAMS = new Set([
  "content",
  "diff",
  "old_content",
  "new_content",
  "old_str",
  "new_str",
  "old",
  "new",
]);

/**
 * Heuristic: check whether a position in `str` falls inside an unterminated
 * single-quote or double-quote span that started AFTER `fromIdx`. Used to
 * distinguish real XML/JSON closing delimiters from literal `</tag>` strings
 * embedded inside shell commands or code content.
 *
 * Returns true if the char at `pos` is inside an open quote region.
 */
const isInsideUnterminatedQuote = (
  str: string,
  pos: number,
  fromIdx: number,
): boolean => {
  let inSingle = false;
  let inDouble = false;
  let escape = false;

  for (let i = fromIdx; i < pos; i++) {
    const ch = str[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === '\\') {
      escape = true;
      continue;
    }
    if (!inDouble && ch === "'") {
      inSingle = !inSingle;
    } else if (!inSingle && ch === '"') {
      inDouble = !inDouble;
    }
  }
  return inSingle || inDouble;
};

export const extractParamValue = (
  content: string,
  paramName: string,
): string | null => {
  // Whether this param holds raw file content (no aggressive trimming allowed)
  const isContentParam = CONTENT_PARAMS.has(paramName);

  // Use manual tag matching to avoid regex confusion with JSX/HTML in content
  // This approach finds the opening tag and then searches for the matching closing tag
  const openingTag = new RegExp(`<${paramName}(?:\\s+[^>]*)?>`, "i");
  const openingMatch = content.match(openingTag);

  if (openingMatch) {
    const startIndex = openingMatch.index! + openingMatch[0].length;

    // Find the matching closing tag by counting nested tags (balanced matching)
    const closingTag = `</${paramName}>`;
    const openingTagPattern = new RegExp(`<${paramName}(?:\\s+[^>]*)?>`, "gi");

    let depth = 1; // We already found one opening tag
    let searchIndex = startIndex;

    while (depth > 0 && searchIndex < content.length) {
      // Find next opening or closing tag
      const nextOpening = content.indexOf(`<${paramName}`, searchIndex);
      const nextClosing = content.indexOf(closingTag, searchIndex);

      // If no closing tag found, this is an error
      if (nextClosing === -1) {
        break;
      }

      // If there's an opening tag before the closing tag, increase depth
      if (nextOpening !== -1 && nextOpening < nextClosing) {
        // Verify it's actually an opening tag (not part of text)
        const potentialTag = content.substring(nextOpening, nextOpening + paramName.length + 2);
        if (potentialTag.match(new RegExp(`^<${paramName}(?:\\s|>)`, "i"))) {
          depth++;
          searchIndex = nextOpening + paramName.length + 1;
        } else {
          searchIndex = nextOpening + 1;
        }
      } else {
        // Candidate closing tag found — but skip it if it lies inside an
        // unterminated quote span (heuristic for shell commands / code that
        // embeds literal "</tag>" strings). Only apply this guard when we're
        // at depth===1 (the outermost match); nested opens still count normally.
        if (
          depth === 1 &&
          isInsideUnterminatedQuote(content, nextClosing, startIndex)
        ) {
          searchIndex = nextClosing + closingTag.length;
          continue;
        }

        // Found a closing tag
        depth--;
        if (depth === 0) {
          // This is the matching closing tag
          let value = content.substring(startIndex, nextClosing);
          // Remove ```text wrappers if present
          value = value.replace(/^```text\s*\n?|\n?```\s*$/g, "");
          const decoded = decodeHtmlEntities(value);
          const result = isContentParam
            ? decoded.replace(/^\n|\n$/g, "")
            : decoded.trim();
          return result;
        }
        searchIndex = nextClosing + closingTag.length;
      }
    }
  }

  // Fallback: Try regex-based extraction (legacy support)
  const standardRegex = new RegExp(
    `<${paramName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${paramName}>`,
    "i",
  );
  const standardMatch = content.match(standardRegex);
  if (standardMatch) {
    let value = standardMatch[1];
    value = value.replace(/^```text\s*\n?|\n?```\s*$/g, "");
    const decoded = decodeHtmlEntities(value);
    const result = isContentParam
      ? decoded.replace(/^\n|\n$/g, "")
      : decoded.trim();
    return result;
  }
  return null;
};


export const detectMissingClosingTag = (
  content: string,
  paramName: string,
  alternativeNames: string[] = [],
): string | null => {
  const allNames = [paramName, ...alternativeNames];

  for (const name of allNames) {
    const openingTag = new RegExp(`<${name}(?:\\s+[^>]*)?>`, 'i');
    const hasOpening = openingTag.test(content);

    if (hasOpening) {
      const closingTag = `</${name}>`;
      const hasClosing = content.includes(closingTag);

      if (!hasClosing) {
        return name; // Found opening but missing closing
      }
    }
  }

  return null;
};

const readTag = (raw: string, tag: string): string | undefined => {
  const m = raw.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? decodeHtmlEntities(m[1].trim()) : undefined;
};

export const readJsonParams = (
  raw: string,
  tool: string,
): Record<string, any> | null => {
  const jsonMatch = raw.match(/```json\s*({[\s\S]*?})\s*```/);
  if (!jsonMatch) return null;
  try {
    const parsed = JSON.parse(jsonMatch[1]);
    return parsed.tool === tool && parsed.params ? parsed.params : null;
  } catch {
    return null;
  }
};

export const pickParam = (
  raw: string,
  jsonParams: Record<string, any> | null,
  name: string,
): string | undefined => {
  const v = jsonParams
    ? jsonParams[name]
    : (readTag(raw, name) ?? raw.match(new RegExp(`${name}="([^"]+)"`))?.[1]);
  return typeof v === "string" ? v.trim() : undefined;
};
