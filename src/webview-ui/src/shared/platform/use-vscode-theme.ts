import { useEffect, useState } from "react";
import { extensionService } from "./extension.service";

export const useVSCodeTheme = () => {
  const [themeKind, setThemeKind] = useState<number>(2);
  const [themeId, setThemeId] = useState<string | undefined>(undefined);
  const [themeVersion, setThemeVersion] = useState<number>(Date.now());

  useEffect(() => {
    const dispose = extensionService.onHostEvent("updateTheme", (message) => {
      setThemeKind(message.theme);
      if (message.themeId) {
        setThemeId(message.themeId);
      }
      if (message.themeVersion) {
        setThemeVersion(message.themeVersion);
      }
    });

    extensionService.send("requestTheme");

    return dispose;
  }, []);

  return { themeKind, themeId, themeVersion };
};