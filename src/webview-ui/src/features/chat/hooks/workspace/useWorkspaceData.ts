/**
 * ------------------------------------------------------------------
 * useWorkspaceData
 * ------------------------------------------------------------------
 * Lấy danh sách file và folder của workspace từ extension host và
 * cập nhật khi host gửi response mới.
 *
 * Main features:
 * - Gửi yêu cầu getWorkspaceFolders khi mount
 * - Lắng nghe workspaceFilesResponse và workspaceFoldersResponse
 * - Trả về availableFiles và availableFolders
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useEffect, useRef } from "react";

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Types ──
import { WorkspaceItem } from "../../types/chat/workspace.types";

// ─── Hook ───────────────────────────────────────────────────────────────
export const useWorkspaceData = () => {
  // ── Refs ──


  // ── State ──
  const [availableFiles, setAvailableFiles] = useState<WorkspaceItem[]>([]);
  const [availableFolders, setAvailableFolders] = useState<WorkspaceItem[]>([]);

  // ── Effects ──
  // Listen for workspace files/folders responses from extension
  useEffect(() => {
    const disposers = [
      extensionService.onHostEvent("workspaceFilesResponse", (data) => {
        if (data.files && !data.error) {
          setAvailableFiles([...data.files]);
        }
      }),
      extensionService.onHostEvent("workspaceFoldersResponse", (data) => {
        if (data.folders && !data.error) {
          setAvailableFolders([...data.folders]);
        }
      }),
    ];

    extensionService.send("getWorkspaceFolders");

    return () => disposers.forEach((dispose) => dispose());
  }, []);

  return {
    availableFiles,
    availableFolders,
  };
};
