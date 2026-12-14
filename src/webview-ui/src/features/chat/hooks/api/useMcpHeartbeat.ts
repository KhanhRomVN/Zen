import { useEffect, useRef } from 'react';

const HEARTBEAT_INTERVAL_MS = 5000;
const HEARTBEAT_RETRIES = 3;
const HEARTBEAT_RETRY_DELAY_MS = 1000;

interface UseMcpHeartbeatOptions {
  apiUrl?: string;
  providerId?: string;
  email?: string;
  enabled: boolean;
  onLost: () => void;
}

interface Heartbeat {
  listeners: Set<() => void>;
  stopped: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

const heartbeats = new Map<string, Heartbeat>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const beatOnce = async (base: string): Promise<boolean> => {
  try {
    const res = await fetch(`${base}/heartbeat`, { method: 'POST' });
    const json = await res.json();
    return res.ok && json?.success === true && json?.data?.alive === true;
  } catch {
    return false;
  }
};

const startHeartbeat = (base: string): Heartbeat => {
  const beat: Heartbeat = { listeners: new Set(), stopped: false };

  const tick = async (): Promise<void> => {
    let ok = false;
    for (let attempt = 1; attempt <= HEARTBEAT_RETRIES && !ok && !beat.stopped; attempt++) {
      ok = await beatOnce(base);
      if (!ok && attempt < HEARTBEAT_RETRIES) await sleep(HEARTBEAT_RETRY_DELAY_MS);
    }
    if (beat.stopped) return;
    if (!ok) {
      try {
        await fetch(`${base}/close`, { method: 'POST' });
      } catch {}
      heartbeats.delete(base);
      beat.listeners.forEach((listener) => listener());
      return;
    }
    beat.timer = setTimeout(tick, HEARTBEAT_INTERVAL_MS);
  };

  heartbeats.set(base, beat);
  void tick();
  return beat;
};

export const useMcpHeartbeat = ({
  apiUrl,
  providerId,
  email,
  enabled,
  onLost,
}: UseMcpHeartbeatOptions): void => {
  const onLostRef = useRef(onLost);
  onLostRef.current = onLost;

  useEffect(() => {
    if (!enabled || !apiUrl || !providerId || !email) return;
    const base = `${apiUrl}/v1/mcp/${providerId}/sessions/${encodeURIComponent(email)}`;
    const beat = heartbeats.get(base) ?? startHeartbeat(base);
    const listener = () => onLostRef.current();
    beat.listeners.add(listener);

    return () => {
      beat.listeners.delete(listener);
      if (beat.listeners.size > 0) return;
      beat.stopped = true;
      if (beat.timer) clearTimeout(beat.timer);
      if (heartbeats.get(base) === beat) heartbeats.delete(base);
    };
  }, [apiUrl, providerId, email, enabled]);
};