import * as React from "react";

type Args = {
  providers: any[];
  currentModel: any;
  currentModelConfig: any;
  currentProviderConfig: any;
  isThinking: boolean;
  isSearch: boolean;
  setIsThinking: (value: boolean) => void;
  setIsSearch: (value: boolean) => void;
};

export const useCapabilityToggleSync = ({
  providers,
  currentModel,
  currentModelConfig,
  currentProviderConfig,
  isThinking,
  isSearch,
  setIsThinking,
  setIsSearch,
}: Args) => {
    // Sync thinking and search toggles when model changes
    React.useEffect(() => {
      if (providers.length === 0 || !currentModel) {
        return;
      }
      const hasThinking =
        currentModel?.is_thinking !== undefined
          ? !!currentModel.is_thinking
          : !!currentModelConfig?.is_thinking;
      const hasSearch =
        currentModel?.is_search !== undefined
          ? !!currentModel.is_search || !!currentProviderConfig?.is_search
          : !!currentModelConfig?.is_search ||
            !!currentProviderConfig?.is_search;

      if (!hasThinking && isThinking) {
        setIsThinking(false);
        try {
          localStorage.setItem("zen-thinking-enabled", "false");
        } catch {}
      }
      if (!hasSearch && isSearch) {
        setIsSearch(false);
        try {
          localStorage.setItem("zen-search-enabled", "false");
        } catch {}
      }
    }, [
      currentModel,
      currentModelConfig,
      currentProviderConfig,
      providers,
      isThinking,
      isSearch,
      setIsThinking,
      setIsSearch,
    ]);
};
