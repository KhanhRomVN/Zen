import React, { createContext, useContext, useState, useEffect } from "react";
import { extensionService } from "@/shared/platform/extension.service";

interface ProjectContextType {
  rootPath: string;
  homedir: string;
  treeView: string;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [rootPath, setRootPath] = useState("");
  const [homedir, setHomedir] = useState("");
  const [treeView, setTreeView] = useState("");

  useEffect(() => {
    const dispose = extensionService.onEvent("projectContextResult", (message) => {
      if (message.data) {
        setRootPath(message.data.rootPath || "");
        setHomedir(message.data.homedir || "");
        setTreeView(message.data.treeView || "");
      }
    });

    extensionService.postMessage({ command: "getProjectContext", requestId: "init" });

    return dispose;
  }, []);

  return (
    <ProjectContext.Provider value={{ rootPath, homedir, treeView }}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (context === undefined) {
    throw new Error("useProject must be used within a ProjectProvider");
  }
  return context;
};
