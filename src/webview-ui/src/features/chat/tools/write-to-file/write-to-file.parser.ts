/**
 * ------------------------------------------------------------------
 * Write To File Parser
 * ------------------------------------------------------------------
 * Parse nội dung tag write_to_file thành params của tool, báo lỗi khi
 * thiếu tag đóng hoặc thiếu tham số bắt buộc.
 *
 * Main functions:
 * - parseWriteToFile() : Trả về WriteToFileParams, kèm isError/errorMessage nếu lỗi
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { detectMissingClosingTag } from "../../utils/tool_parser.util";
import { extractParamValue } from '../../utils/tool_parser.util';

// ─── Constants ──────────────────────────────────────────────────────────
// Enable debug logs via localStorage
const DEBUG_PARSER =
  typeof window !== 'undefined' && window.localStorage?.getItem('zen_debug_parser') === 'true';

// ─── Types ──────────────────────────────────────────────────────────────
export interface WriteToFileParams {
  file_path: string;
  content: string;
  /** Tên tool gốc trước khi convert (vd: "create_file" từ Claude) — dùng cho result string */
  original_tool_name?: string;
}

export const parseWriteToFile = (
  innerContent: string,
): WriteToFileParams & { isError?: boolean; errorMessage?: string } => {
  // Parse according to tools-reference.ts schema: file_path and content
  const filePath = extractParamValue(innerContent, 'file_path');
  const content = extractParamValue(innerContent, 'content');
  const originalToolName = extractParamValue(innerContent, 'original_tool_name') || undefined;

  // Check for missing closing tags with specific error messages
  const missingClosingTags: string[] = [];

  if (!filePath) {
    const missingTag = detectMissingClosingTag(innerContent, 'file_path', ['path']);
    if (missingTag) {
      missingClosingTags.push(missingTag);
    }
  }

  if (!content) {
    const missingTag = detectMissingClosingTag(innerContent, 'content');
    if (missingTag) {
      missingClosingTags.push(missingTag);
    }
  }

  // If missing closing tags detected, provide specific error
  if (missingClosingTags.length > 0) {
    if (DEBUG_PARSER) {
      console.warn(
        `[Zen][WriteToFileParser] ⚠️ Missing closing tags: ${missingClosingTags.join(', ')}`,
      );
    }
    return {
      file_path: filePath || '',
      content: content || '',
      original_tool_name: originalToolName,
      isError: true,
      errorMessage: `Missing closing tag(s): ${missingClosingTags.map((tag) => `</${tag}>`).join(', ')}`,
    };
  }

  // Validate required parameters (for cases where tags don't exist at all)
  // Distinguish null (tag absent) from "" (tag present but empty). Writing an
  // empty file is a legitimate operation, so <content></content> must not be
  // treated as missing.
  const missingParams: string[] = [];
  if (!filePath || filePath.trim() === '') {
    missingParams.push('file_path');
  }
  if (content === null) {
    missingParams.push('content');
  }

  // If any required param is missing, return error
  if (missingParams.length > 0) {
    if (DEBUG_PARSER) {
      console.warn(`[Zen][WriteToFileParser] ⚠️ Missing parameters: ${missingParams.join(', ')}`);
    }
    return {
      file_path: filePath || '',
      content: content || '',
      original_tool_name: originalToolName,
      isError: true,
      errorMessage: `Missing required parameter(s): ${missingParams.join(', ')}`,
    };
  }

  return {
    file_path: filePath || '',
    content: content || '',
    original_tool_name: originalToolName,
  };
};
