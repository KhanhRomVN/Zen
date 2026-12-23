/**
 * ------------------------------------------------------------------
 * Claude Sandbox Tool Normalizer
 * ------------------------------------------------------------------
 * Loại bỏ các đoạn marker tool nội bộ của Claude sandbox khỏi nội dung
 * response thô trước khi đưa vào parser.
 *
 * Main functions:
 * - cleanClaudeSandboxTools() : Xóa các đoạn marker tool và trim kết quả
 * ------------------------------------------------------------------
 */

// ─── Constants ──────────────────────────────────────────────────────────
// Marker được nối chuỗi để tránh bị cắt khi truyền qua công cụ
const TOOL_MARKER_START = '__CLAUDE_' + 'TOOL__:';
const TOOL_MARKER_END = '__END_' + 'TOOL__';

// ─── Functions ──────────────────────────────────────────────────────────
export const cleanClaudeSandboxTools = (rawContent: string): string => {
  if (!rawContent.includes(TOOL_MARKER_START)) return rawContent;

  let result = '';
  let remaining = rawContent;

  while (remaining.length > 0) {
    const startIdx = remaining.indexOf(TOOL_MARKER_START);
    if (startIdx === -1) {
      result += remaining;
      break;
    }

    result += remaining.slice(0, startIdx);
    const afterStart = remaining.slice(startIdx + TOOL_MARKER_START.length);
    const endIdx = afterStart.indexOf(TOOL_MARKER_END);

    // ASSUMED: marker without the end marker is truncated garbage, drop it to the end
    if (endIdx === -1) break;

    remaining = afterStart.slice(endIdx + TOOL_MARKER_END.length);
  }

  return result.trim();
};
