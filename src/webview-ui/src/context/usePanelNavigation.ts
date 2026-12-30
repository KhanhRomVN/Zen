import { useCallback, useEffect, useState } from "react";
import { extensionService } from "@/shared/platform/extension.service";

export type PanelName = "history" | "settings" | "accounts" | "marketplace";

export const usePanelNavigation = (onNewChat: () => void) => {
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAccounts, setShowAccounts] = useState(false);
  const [showMarketplace, setShowMarketplace] = useState(false);

  useEffect(() => {
    const showPanel = (panel: PanelName) => () => {
      setShowHistory(panel === "history");
      setShowSettings(panel === "settings");
      setShowAccounts(panel === "accounts");
      setShowMarketplace(panel === "marketplace");
      window.dispatchEvent(new CustomEvent("zen:panel-change"));
    };

    const disposers = [
      extensionService.onHostNavigation("showHistory", showPanel("history")),
      extensionService.onHostNavigation("showSettings", showPanel("settings")),
      extensionService.onHostNavigation("showAccounts", showPanel("accounts")),
      extensionService.onHostNavigation(
        "showMarketplace",
        showPanel("marketplace"),
      ),
      extensionService.onHostNavigation("newChat", () => {
        setShowHistory(false);
        setShowSettings(false);
        setShowAccounts(false);
        setShowMarketplace(false);
        onNewChat();
      }),
    ];

    return () => disposers.forEach((dispose) => dispose());
  }, [onNewChat]);

  const closeHistoryAndSettings = useCallback(() => {
    setShowHistory(false);
    setShowSettings(false);
  }, []);
  const openAccounts = useCallback(() => setShowAccounts(true), []);
  const openHistory = useCallback(() => setShowHistory(true), []);
  const closeHistory = useCallback(() => setShowHistory(false), []);
  const closeSettings = useCallback(() => setShowSettings(false), []);
  const closeAccounts = useCallback(() => setShowAccounts(false), []);
  const closeMarketplace = useCallback(() => setShowMarketplace(false), []);

  return {
    showHistory,
    showSettings,
    showAccounts,
    showMarketplace,
    closeHistoryAndSettings,
    openAccounts,
    openHistory,
    closeHistory,
    closeSettings,
    closeAccounts,
    closeMarketplace,
  };
};