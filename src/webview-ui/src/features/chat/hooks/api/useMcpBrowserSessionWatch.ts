/**
 * ------------------------------------------------------------------
 * useMcpBrowserSessionWatch
 * ------------------------------------------------------------------
 * Theo dõi sự sống của browser session MCP bằng heartbeat định kỳ.
 * Các hook cùng một session dùng chung một heartbeat; khi mất kết nối
 * sẽ đóng session và gọi onLost cho mọi listener.
 *
 * Main features:
 * - Heartbeat mỗi 5s, retry 3 lần trước khi coi là mất session
 * - Chia sẻ heartbeat giữa các hook cùng session
 * - Dừng heartbeat khi không còn listener
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useRef } from 'react';

// ─── Constants ──────────────────────────────────────────────────────────
const HEARTBEAT_INTERVAL_MS = 5000;
const HEARTBEAT_RETRIES = 3;
const HEARTBEAT_RETRY_DELAY_MS = 1000;

// ─── Interfaces ─────────────────────────────────────────────────────────
interface UseMcpBrowserSessionWatchOptions {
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

// ─── Functions ──────────────────────────────────────────────────────────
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

// ─── Hook ───────────────────────────────────────────────────────────────
export const useMcpBrowserSessionWatch = ({
  apiUrl,
  providerId,
  email,
  enabled,
  onLost,
}: UseMcpBrowserSessionWatchOptions): void => {
  // ── Refs ──
  const onLostRef = useRef(onLost);
  onLostRef.current = onLost;

  // ── Effects ──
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