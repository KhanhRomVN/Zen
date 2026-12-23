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
/** A file or folder in the workspace. */
export interface WorkspaceItem {
  path: string;
  type: "file" | "folder";
  lastModified?: number;
  size?: number;
}


