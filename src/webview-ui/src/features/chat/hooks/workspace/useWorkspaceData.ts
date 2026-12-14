import { useState, useEffect, useRef } from "react";
import { WorkspaceItem } from "../../types/workspace.types";
import { extensionService } from "@/shared/platform/extension.service";

export const useWorkspaceData = () => {
  const renderCountRef = useRef(0);
  const filesUpdateCountRef = useRef(0);
  const foldersUpdateCountRef = useRef(0);

  renderCountRef.current += 1;

  const [availableFiles, setAvailableFiles] = useState<WorkspaceItem[]>([]);
  const [availableFolders, setAvailableFolders] = useState<WorkspaceItem[]>([]);


  // Listen for workspace files/folders responses from extension
  useEffect(() => {
    const disposers = [
      extensionService.onHostEvent("workspaceFilesResponse", (data) => {
        if (data.files && !data.error) {
          filesUpdateCountRef.current += 1;
          setAvailableFiles([...data.files]);
        }
      }),
      extensionService.onHostEvent("workspaceFoldersResponse", (data) => {
        if (data.folders && !data.error) {
          foldersUpdateCountRef.current += 1;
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
