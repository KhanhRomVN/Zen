import React, { createContext, ReactNode } from "react";
import { useVSCodeTheme } from "@/shared/platform/use-vscode-theme";

interface ThemeContextType {}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const theme = useVSCodeTheme();

  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
};