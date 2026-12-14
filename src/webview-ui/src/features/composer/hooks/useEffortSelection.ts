import * as React from "react";
import { getModelEffortInfo } from "../components/EffortDropdown";
import type { EffortLevel } from "../components/EffortDropdown";

type Args = {
  providers: any[];
  currentModel: any;
  setCurrentModel: (model: any) => void;
};

export const useEffortSelection = ({
  providers,
  currentModel,
  setCurrentModel,
}: Args) => {
    const effortInfo = React.useMemo(
      () => {
        if (!providers.length || !currentModel?.providerId || !currentModel?.id) {
          return null;
        }
        return getModelEffortInfo(
          providers,
          currentModel.providerId,
          currentModel.id,
        );
      },
      [providers, currentModel?.providerId, currentModel?.id],
    );

    const handleEffortChange = React.useCallback(
      (lvl: EffortLevel) => {
        if (!currentModel?.providerId || !effortInfo || !providers.length) return;
        const nextId = `${effortInfo.base}-${lvl}`;
        const prov = providers.find(
          (p: any) =>
            p.provider_id?.toLowerCase() ===
            currentModel.providerId.toLowerCase(),
        );
        const modelObj = prov?.models?.find((m: any) => m.id === nextId);
        if (!modelObj) return;
        setCurrentModel({
          ...currentModel,
          id: nextId,
          modelId: nextId,
          name: modelObj.name || nextId,
          is_thinking: modelObj.is_thinking ?? false,
          is_search: modelObj.is_search ?? false,
          is_image_upload: modelObj.is_image_upload ?? false,
          is_video_upload: modelObj.is_video_upload ?? false,
          is_audio_upload: modelObj.is_audio_upload ?? false,
          is_file_upload: modelObj.is_file_upload ?? false,
        });
      },
      [currentModel, effortInfo, providers, setCurrentModel],
    );
    return { effortInfo, handleEffortChange };
};
