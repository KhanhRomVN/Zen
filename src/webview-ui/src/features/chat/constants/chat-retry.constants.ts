/**
 * ------------------------------------------------------------------
 * Chat Retry Constants
 * ------------------------------------------------------------------
 * Các ngưỡng giới hạn số lần retry khi response của LLM không hợp lệ
 * hoặc phải gọi lại ở chế độ mock.
 *
 * Main constants:
 * - MAX_NO_TAG_RETRY   : Số lần retry tối đa khi response không có tag
 * - MAX_MOCK_REQUESTS  : Số request mock tối đa
 * ------------------------------------------------------------------
 */

// ─── Constants ──────────────────────────────────────────────────────────
export const MAX_NO_TAG_RETRY = 5;
export const MAX_MOCK_REQUESTS = 2;