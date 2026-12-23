/**
 * ------------------------------------------------------------------
 * Tool Logic
 * ------------------------------------------------------------------
 * Kiểu ToolLogic và các hàm tra logic dùng chung của từng tool.
 *
 * Main features:
 * - ToolLogic      : Interface logic của một tool
 * - ToolFileChange : Thống kê thay đổi file của tool
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { useSyncExternalStore } from "react";
import { getToolDef } from "./tool.registry";

import type { ToolLogic, ToolFileChange, XmlFileChangeMap } from "./tool-logic.types";
export type { ToolLogic, ToolFileChange, XmlFileChangeMap };

const getLogicLoader = (name: string) => getToolDef(name)?.loadLogic;

const cache = new Map<string, ToolLogic>();
const pending = new Map<string, Promise<ToolLogic | null>>();
const listeners = new Set<() => void>();
let version = 0;

export const loadToolLogic = (name: string): Promise<ToolLogic | null> => {
  const cached = cache.get(name);
  if (cached) return Promise.resolve(cached);
  const loader = getLogicLoader(name);
  if (!loader) return Promise.resolve(null);
  let p = pending.get(name);
  if (!p) {
    p = loader()
      .then((m) => {
        cache.set(name, m.default);
        version++;
        listeners.forEach((l) => l());
        return m.default;
      })
      .catch((e) => {
        console.error(`[Zen][tool-logic] Failed to load "${name}"`, e);
        pending.delete(name);
        return null;
      });
    pending.set(name, p);
  }
  return p;
};

export const getToolLogic = (name: string): ToolLogic | undefined => {
  if (!cache.has(name) && getLogicLoader(name)) void loadToolLogic(name);
  return cache.get(name);
};


const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** Re-render khi có module logic mới được import động xong — dùng làm dependency cho useMemo. */
export const useToolLogicVersion = (): number => {
  return useSyncExternalStore(subscribe, () => version);
};

export const isFileMutationTool = (name: string): boolean =>
  !!getToolDef(name)?.isFileMutation;
