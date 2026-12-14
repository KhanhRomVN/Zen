import { useCallback, useEffect, useState } from 'react';

const POLL_INTERVAL_MS = 5000;

interface UseMcpSessionStatusOptions {
  apiUrl?: string;
  providerId?: string;
  email?: string;
  profileFolder?: string;
  enabled: boolean;
}

export const useMcpSessionStatus = ({
  apiUrl,
  providerId,
  email,
  profileFolder,
  enabled,
}: UseMcpSessionStatusOptions) => {
  const [isClosed, setIsClosed] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    if (!enabled || !apiUrl || !providerId) {
      setIsClosed(false);
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async (): Promise<void> => {
      let alive = false;
      let failed = false;
      if (email) {
        try {
          const res = await fetch(
            `${apiUrl}/v1/mcp/${providerId}/sessions/${encodeURIComponent(email)}/status`,
          );
          const json = await res.json();
          alive = json?.data?.alive === true;
        } catch {
          failed = true;
        }
      }
      if (cancelled) return;
      if (!failed) {
        setIsClosed(!alive);
        setIsVerified(alive);
      }
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, apiUrl, providerId, email]);

  const open = useCallback(async (): Promise<void> => {
    if (!apiUrl || !providerId || !email || isOpening) return;
    setIsOpening(true);
    const logResponse = async (step: string, res: Response): Promise<void> => {};
    try {
      if (profileFolder) {
        const sessionRes = await fetch(`${apiUrl}/v1/mcp/${providerId}/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, profile_folder: profileFolder }),
        });
        await logResponse('create session', sessionRes);
      }
      const openRes = await fetch(
        `${apiUrl}/v1/mcp/${providerId}/sessions/${encodeURIComponent(email)}/open`,
        { method: 'POST' },
      );
      await logResponse('open session', openRes);
    } catch (err) {
      console.error('[DEBUG][McpSessionStatus] open failed', err);
    } finally {
      setIsOpening(false);
    }
  }, [apiUrl, providerId, email, profileFolder, isOpening]);

  return { isClosed, isOpening, isVerified: enabled && isVerified, open };
};
