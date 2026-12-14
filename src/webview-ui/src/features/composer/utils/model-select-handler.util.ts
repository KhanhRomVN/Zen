type Args = {
  providers: any[];
  setShowModelDrawer: (value: boolean) => void;
  setCurrentModel: (model: any) => void;
  setCurrentAccount: (account: any) => void;
};

export const createModelSelectHandler =
  ({
    providers,
    setShowModelDrawer,
    setCurrentModel,
    setCurrentAccount,
  }: Args) =>
  (selected: any) => {
                  const prov = providers.find(
                    (p: any) => p.provider_id === selected.providerId,
                  );
                  const modelObj = prov?.models?.find(
                    (m: any) => m.id === selected.modelId,
                  );
                  let faviconUrl = "";
                  if (prov?.website) {
                    try {
                      faviconUrl = `${new URL(prov.website).origin}/favicon.ico`;
                    } catch {}
                  }

                  const newModel = {
                    ...selected,
                    id: selected.modelId,
                    name: modelObj?.name || selected.modelId,
                    favicon: faviconUrl,
                    is_thinking: modelObj?.is_thinking ?? false,
                    is_search: modelObj?.is_search ?? false,
                    is_image_upload: modelObj?.is_image_upload ?? false,
                    is_video_upload: modelObj?.is_video_upload ?? false,
                    is_audio_upload: modelObj?.is_audio_upload ?? false,
                    is_file_upload: modelObj?.is_file_upload ?? false,
                  };

                  const newAccount = {
                    id: selected.accountId,
                    email: selected.email,
                    provider_id: selected.accountProviderId,
                    profile_folder: selected.profile_folder,
                    usage: selected.usage ?? null,
                    period_requests: selected.period_requests ?? null,
                    period_tokens: selected.period_tokens ?? null,
                  };

                  setCurrentModel(newModel);
                  setCurrentAccount(newAccount);
                  setShowModelDrawer(false);
  };
