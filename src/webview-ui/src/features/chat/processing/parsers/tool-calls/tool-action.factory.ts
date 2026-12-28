/**
 * ------------------------------------------------------------------
 * Tool Action Factory
 * ------------------------------------------------------------------
 * Tạo ToolAction từ tên tool và nội dung thô bằng parser đã đăng ký.
 *
 * Main functions:
 * - createToolAction() : Parse nội dung tool thành ToolAction (null nếu
 *                        không có parser)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { getToolParser } from '../../../services/tool_loader.service';

// ── Types ──
import type { TagType } from '../../../types/tool/tag.types';
import type { ToolAction } from '../../../types/chat/response.types';

// ─── Functions ──────────────────────────────────────────────────────────
export const createToolAction = (
  toolName: string,
  inner: string,
  rawXml: string,
): ToolAction | null => {
  const parse = getToolParser(toolName);
  if (!parse) return null;
  const params = parse(inner);
  const errorMessage: string | undefined = params?.errorMessage || params?._validationError;
  return {
    type: toolName as TagType,
    params,
    rawXml,
    ...(errorMessage ? { isError: true, errorMessage } : {}),
  };
};