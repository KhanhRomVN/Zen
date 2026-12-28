/**
 * ------------------------------------------------------------------
 * Workspace Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cho file/folder trong workspace.
 *
 * Main types:
 * - WorkspaceItem : File hoặc folder trong workspace
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface WorkspaceItem {
  path: string;
  type: "file" | "folder";
  lastModified?: number;
  size?: number;
}
