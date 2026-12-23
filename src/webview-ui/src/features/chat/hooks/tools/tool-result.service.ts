/**
 * ------------------------------------------------------------------
 * Tool Result Service
 * ------------------------------------------------------------------
 * Các helper xử lý chuỗi kết quả tool: nhận diện lỗi, bóc định dạng
 * và áp giới hạn input token trước khi gửi lại cho LLM.
 *
 * Main functions:
 * - isToolResultError()        : Kiểm tra kết quả có phải lỗi
 * - stripToolResultFormatting(): Bỏ prefix và code fence của kết quả
 * - applyInputTokenLimit()     : Thay kết quả bằng thông báo nếu vượt token
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { countTokens } from "@/shared/utils/tokenizer.util";

// ─── Functions ──────────────────────────────────────────────────────────
export const isToolResultError = (result: string): boolean =>
  /^\[.*?\] Result: Error/.test(result) ||
  /^(?:Output: )?\[.*?\] Tool execution (?:blocked|rejected)/.test(result);

export const stripToolResultFormatting = (result: string): string => {
  let cleanOutput = result;
  const prefixMatch = result.match(/^\[.*?\] Result:\s*/);
  if (prefixMatch) cleanOutput = result.substring(prefixMatch[0].length);
  if (cleanOutput.startsWith("```\n") && cleanOutput.endsWith("\n```"))
    cleanOutput = cleanOutput.substring(4, cleanOutput.length - 4);
  else if (cleanOutput.startsWith("```") && cleanOutput.endsWith("```"))
    cleanOutput = cleanOutput.substring(3, cleanOutput.length - 3);
  return cleanOutput;
};

export const applyInputTokenLimit = (
  content: string,
  max: number | null,
): string => {
  if (max === null) return content;
  const tokens = countTokens(content);
  if (tokens <= max) return content;
  return `[System] Your last action exceeded the allowed input token limit. Total allowed: ${max.toLocaleString()} tokens, but your request was ${tokens.toLocaleString()} tokens. The tool result was NOT sent. Retry with a smaller scope (e.g. read_file with start_line/end_line, a narrower grep, fewer files per turn).`;
};