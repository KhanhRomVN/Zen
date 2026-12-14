import React from "react";
import { ThemeProvider } from "./ThemeContext";
import { SettingsProvider } from "./SettingsContext";
import { BackendConnectionProvider } from "./BackendConnectionContext";
import { ProjectProvider } from "./ProjectContext";

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ThemeProvider>
    <SettingsProvider>
      <BackendConnectionProvider>
        <ProjectProvider>{children}</ProjectProvider>
      </BackendConnectionProvider>
    </SettingsProvider>
  </ThemeProvider>
);