import { useEffect, useRef, useState } from "react";
import { getToolDef } from "../../registries/tool_catalog";

const SLOW_TOOL_MS = 60_000;

/** Trả về index các action của message cuối đã chạy quá SLOW_TOOL_MS mà chưa xong. */
export const useSlowTools = (
  messages: any[],
  toolOutputs: Record<string, any> | undefined,
  failedActions: Set<string>,
  rejectedActions: Set<string>,
  isRestored: boolean,
): Set<number> => {
  const [tick, setTick] = useState(0);
  const startedAtRef = useRef(new Map<string, number>());

  const last = messages[messages.length - 1];
  const running: { id: string; index: number; immediate?: boolean }[] = [];
  if (!isRestored && last?.role === "assistant" && !last.isCancelled) {
    (last.parsed?.actions ?? []).forEach((action: any, index: number) => {
      const id = `${last.id}-action-${index}`;
      if (action.isError || failedActions.has(id) || rejectedActions.has(id))
        return;

      const output = toolOutputs?.[id];
      if (output && !(output.terminalId && !output.done && !output.isError))
        return;
      running.push({
        id,
        index,
        immediate: getToolDef(action.type)?.requiresUserAction,
      });
    });
  }
  const runningKey = running.map((r) => r.id).join(",");

  useEffect(() => {
    if (!runningKey) return;
    const now = Date.now();
    const waits: number[] = [];
    runningKey.split(",").forEach((id) => {
      const startedAt = startedAtRef.current.get(id) ?? now;
      startedAtRef.current.set(id, startedAt);
      const wait = startedAt + SLOW_TOOL_MS - now;
      if (wait > 0) waits.push(wait);
    });
    if (!waits.length) return;
    const timer = setTimeout(() => setTick((v) => v + 1), Math.min(...waits));
    return () => clearTimeout(timer);
  }, [runningKey, tick]);

  const now = Date.now();
  return new Set(
    running
      .filter(
        (r) =>
          r.immediate ||
          now - (startedAtRef.current.get(r.id) ?? now) >= SLOW_TOOL_MS,
      )
      .map((r) => r.index),
  );
};
