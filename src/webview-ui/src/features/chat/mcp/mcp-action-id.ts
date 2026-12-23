/**
 * ------------------------------------------------------------------
 * MCP Action Id
 * ------------------------------------------------------------------
 * Namespace action id của tool call đến từ MCP bridge, để các hook chat
 * bỏ qua event host không thuộc conversation.
 *
 * Main features:
 * - MCP_ACTION_PREFIX : Tiền tố action id của MCP
 * - isMcpActionId()   : Kiểm tra action id có thuộc MCP không
 * ------------------------------------------------------------------
 */

// ─── Constants ──────────────────────────────────────────────────────────
export const MCP_ACTION_PREFIX = 'mcp-';

// ─── Functions ──────────────────────────────────────────────────────────
export const isMcpActionId = (actionId: unknown): boolean =>
  typeof actionId === 'string' && actionId.startsWith(MCP_ACTION_PREFIX);