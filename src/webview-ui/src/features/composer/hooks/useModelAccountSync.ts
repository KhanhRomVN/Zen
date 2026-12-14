import * as React from 'react';
import type { useDbFetch } from '@/shared/hooks/useDbFetch';

type Args = {
  providers: any[];
  isLoadingCache: boolean;
  currentModel: any;
  currentAccount: any;
  setCurrentModel: (model: any) => void;
  setCurrentAccount: (account: any) => void;
  dbFetch: ReturnType<typeof useDbFetch>;
  pendingAccountIdRef: React.MutableRefObject<string | null>;
};

export const useModelAccountSync = ({
  providers,
  isLoadingCache,
  currentModel,
  currentAccount,
  setCurrentModel,
  setCurrentAccount,
  dbFetch,
  pendingAccountIdRef,
}: Args) => {
  // 🔍 VALIDATION: Check if currentModel and currentAccount still exist after providers loaded
  React.useEffect(() => {
    if (providers.length === 0 || isLoadingCache) return;

    let needsReset = false;

    // Validate currentModel
    if (currentModel?.id && currentModel?.providerId) {
      const provider = providers.find(
        (p: any) => p.provider_id?.toLowerCase() === currentModel.providerId?.toLowerCase(),
      );

      if (!provider) {
        console.warn(`[Composer] Provider ${currentModel.providerId} not found - resetting model`);
        needsReset = true;
      } else {
        const modelExists = provider.models?.some(
          (m: any) => m.id?.toLowerCase() === currentModel.id?.toLowerCase(),
        );

        if (!modelExists) {
          console.warn(
            `[Composer] Model ${currentModel.id} not found in provider ${currentModel.providerId} - resetting model`,
          );
          needsReset = true;
        }
      }
    }

    // Validate currentAccount (async check)
    if (currentAccount?.id && currentModel?.providerId && !needsReset) {
      const validateAccount = async () => {
        try {
          const response = await dbFetch(
            `/v1/accounts?page=1&limit=50&provider_id=${currentModel.providerId}`,
          );
          const result = await response.json();

          if (result.success && result.data?.accounts) {
            const matchedAccount = result.data.accounts.find(
              (a: any) => a.id === currentAccount.id,
            );

            if (!matchedAccount) {
              console.warn(
                `[Composer] Account ${currentAccount.id} not found - resetting model + account`,
              );
              // Account đã bị xóa → reset luôn model để triggerUI về "Select Model",
              // tránh giữ provider_id + model_id mà thiếu account.
              setCurrentModel(null);
              setCurrentAccount(null);
            } else if (matchedAccount.email && matchedAccount.email !== currentAccount.email) {
              // Email trong cache là snapshot cũ — account có thể đã bị sửa ở cửa sổ khác.
              // Cập nhật lại để triggerUI hiển thị email mới nhất từ server.
              setCurrentAccount({
                ...currentAccount,
                email: matchedAccount.email,
              });
            }
          }
        } catch (error) {
          console.error('[Composer] Failed to validate account:', error);
        }
      };

      validateAccount();
    }

    if (needsReset) {
      setCurrentModel(null);
      setCurrentAccount(null);
    }
  }, [
    providers,
    currentModel,
    currentAccount,
    isLoadingCache,
    dbFetch,
    setCurrentModel,
    setCurrentAccount,
  ]);

  // Handle auto-selection of account from cache once providers are loaded
  React.useEffect(() => {
    if (
      pendingAccountIdRef.current &&
      providers.length > 0 &&
      (!currentAccount?.email || currentAccount?._partial) &&
      currentModel?.providerId
    ) {
      const fetchAccountsForProvider = async () => {
        try {
          const response = await dbFetch(
            `/v1/accounts?page=1&limit=50&provider_id=${currentModel.providerId}`,
          );
          const result = await response.json();
          if (result.success && result.data?.accounts) {
            const acc = result.data.accounts.find((a: any) => a.id === pendingAccountIdRef.current);
            if (acc) {
              setCurrentAccount(acc);
              pendingAccountIdRef.current = null; // Mark as resolved
            }
          }
        } catch (error) {
          // ignore
        }
      };
      fetchAccountsForProvider();
    }
  }, [providers, currentModel, currentAccount, dbFetch, setCurrentAccount]);
};
