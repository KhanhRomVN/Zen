import { useCallback, useEffect, useState } from "react";
import { extensionService } from "@/shared/platform/extension.service";

type State = {
  latest: string | null;
  running: { port: number; pid: number; version: string | null } | null;
};
type Action = "status" | "kill";

export function useAIWeb2API(apiUrl: string) {
  const [state, setState] = useState<State | null>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    (action: Action) => {
      const requestId = `aiweb2api-${action}-${Date.now()}`;
      const onMessage = (event: MessageEvent) => {
        const data = event.data;
        if (data?.requestId !== requestId) return;
        extensionService.removeMessageListener(onMessage);
        setPending(null);
        if (data.error) setError(data.error);
        else setState(data.state);
      };
      extensionService.addMessageListener(onMessage);
      if (action !== "status") {
        setPending(action);
        setError(null);
      }
      extensionService.postMessage({
        command: "aiweb2api",
        action,
        apiUrl,
        requestId,
      });
    },
    [apiUrl],
  );

  useEffect(() => send("status"), [send]);

  return {
    state,
    pending,
    error,
    kill: () => send("kill"),
    refresh: useCallback(() => send("status"), [send]),
  };
}