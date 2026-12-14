import * as React from "react";
export const useModelCapabilities = (
  currentModel: any,
  currentModelConfig: any,
  currentProviderConfig: any,
) => {
  const showThinkingButton = React.useMemo(() => {
    return currentModel?.is_thinking !== undefined
      ? !!currentModel.is_thinking
      : !!currentModelConfig?.is_thinking;
  }, [currentModel, currentModelConfig]);

  const showSearchButton = React.useMemo(() => {
    let result: boolean;
    if (currentModel?.is_search !== undefined) {
      result = !!currentModel.is_search;
    } else if (currentModelConfig?.is_search !== undefined) {
      result = !!currentModelConfig.is_search;
    } else {
      result = !!currentProviderConfig?.is_search;
    }
    return result;
  }, [currentModel, currentModelConfig, currentProviderConfig]);

  const supportsUpload = React.useMemo(() => {
    let result: boolean;
    if (currentModel?.is_image_upload !== undefined) {
      result = !!currentModel.is_image_upload;
    } else if (currentModelConfig?.is_image_upload !== undefined) {
      result = !!currentModelConfig.is_image_upload;
    } else {
      result = false;
    }

    return result;
  }, [currentModel, currentProviderConfig, currentModelConfig]);

  const supportsImageGenerator = React.useMemo(() => {
    return currentModel?.is_image_generator === true;
  }, [currentModel]);

  const supportsVideoGenerator = React.useMemo(() => {
    return currentModel?.is_video_generator === true;
  }, [currentModel]);

  const supportsDeepResearch = React.useMemo(() => {
    return currentModel?.is_deep_research === true;
  }, [currentModel]);

  return {
    showThinkingButton,
    showSearchButton,
    supportsUpload,
    supportsImageGenerator,
    supportsVideoGenerator,
    supportsDeepResearch,
  };
};

export const useProvidersConfig = (currentModel: any, providers: any[]) => {
  const currentProviderConfig = React.useMemo(() => {
    if (!currentModel?.providerId || !providers.length) {
      return null;
    }
    const found = providers.find(
      (p) =>
        p.provider_id?.toLowerCase() === currentModel.providerId?.toLowerCase(),
    );
    return found ?? null;
  }, [currentModel?.providerId, providers]);

  const currentModelConfig = React.useMemo(() => {
    if (!currentProviderConfig || !currentModel?.id) {
      return null;
    }
    const found = currentProviderConfig.models?.find(
      (m: any) => m.id?.toLowerCase() === currentModel.id?.toLowerCase(),
    );
    return found ?? null;
  }, [currentProviderConfig, currentModel?.id]);

  return { currentProviderConfig, currentModelConfig };
};
