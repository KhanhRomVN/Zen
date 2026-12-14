import * as React from "react";
import { getClientId } from "../utils/client_id.util";
import type { useDbFetch } from "@/shared/hooks/useDbFetch";
import type { ComposerProps } from "../types/composer.types";

type Args = {
  currentAccount: ComposerProps["currentAccount"];
  folderPath: ComposerProps["folderPath"];
  apiUrl: unknown;
  dbFetch: ReturnType<typeof useDbFetch>;
};

export const useAccountPresence = ({
  currentAccount,
  folderPath,
  apiUrl,
  dbFetch,
}: Args) => {
    // ─── Presence heartbeat ──────────────────────────────────────────
    // Báo cho backend biết cửa sổ này đang active account nào, để các
    // cửa sổ khác thấy badge "In use". Gửi ngay khi account đổi và lặp
    // lại mỗi 20s; release account cũ khi đổi/đóng.
    React.useEffect(() => {
      const accountId = currentAccount?.id;
      if (!accountId) return;
      const clientId = getClientId();
      const projectName =
        (folderPath || "").replace(/[\\/]+$/, "").split(/[\\/]/).pop() || "";
      let cancelled = false;
      const beat = () => {
        if (cancelled) return;
        dbFetch(`/v1/accounts/${accountId}/presence`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId, projectName }),
        }).catch(() => {});
      };
      beat();
      const intervalId = setInterval(beat, 20000);
      return () => {
        cancelled = true;
        clearInterval(intervalId);
        dbFetch(
          `/v1/accounts/${accountId}/presence?clientId=${encodeURIComponent(clientId)}`,
          { method: "DELETE" },
        ).catch(() => {});
      };
    }, [currentAccount?.id, apiUrl, dbFetch, folderPath]);
};
