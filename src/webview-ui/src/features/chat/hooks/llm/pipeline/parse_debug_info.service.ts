/**
 * ------------------------------------------------------------------
 * Parse Debug Info Service
 * ------------------------------------------------------------------
 * Tạo thông tin debug cho kết quả parse response của LLM: trạng thái
 * từng action, tham số đã trích xuất và thống kê content block.
 *
 * Main functions:
 * - buildParseDebugInfo() : Dựng parseDebugInfo từ ParsedResponse
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolAction } from "../../../types/chat/response.types";

// ─── Functions ──────────────────────────────────────────────────────────
export const buildParseDebugInfo = (parsed: any) => {
  const actions = parsed.actions.map((action: ToolAction, index: number) => {
    const hasError = action.isError || action.errorMessage;
    const status = hasError ? "error" : "success";
    const extractedParams = Object.entries(action.params).map(
      ([name, value]) => ({
        name,
        found: value !== undefined && value !== null && value !== "",
        length: typeof value === "string" ? value.length : undefined,
      }),
    );
    return {
      index,
      type: action.type,
      params: action.params,
      status,
      errorMessage: action.errorMessage,
      errorCode: action.errorCode,
      extractedParams,
    };
  });

  const contentBlockStats = parsed.contentBlocks.reduce(
    (acc: any, block: any) => {
      acc[block.type] = (acc[block.type] || 0) + 1;
      return acc;
    },
    {},
  );

  return {
    totalActions: parsed.actions.length,
    successfulActions: actions.filter((a: any) => a.status === "success").length,
    failedActions: actions.filter((a: any) => a.status === "error").length,
    actions,
    contentBlocks: parsed.contentBlocks.map((block: any, index: number) => ({
      index,
      type: block.type,
      contentLength: block.content?.length || 0,
      language: block.language,
      actionIndex: block.actionIndex,
    })),
    contentBlockStats,
  };
};