import { useSyncExternalStore } from "react";
import { TOOL_DEFS, getToolDef } from "./tool.registry";

export interface ToolFileChange {
  additions: number;
  deletions: number;
  deleted: boolean;
}

export type XmlFileChangeMap = Map<
  string,
  { additions: number; deletions: number }
>;

export interface ToolLogic {
  isFileMutation?: boolean;
  formatAction?: (action: { params: Record<string, any> }) => string;
  getFileChange?: (params: Record<string, any>) => ToolFileChange | null;
  getCompletedTooltip?: (ctx: {
    lineCount?: number;
    lineRange?: string;
    fileCount?: number;
    matchCount?: number;
    diffStats?: { added: number; removed: number } | null;
  }) => string;
  needsSingleLineReview?: (params: Record<string, any>) => boolean;
  buildSingleLineRejection?: (params: Record<string, any>) => string;
  scanXmlFileChanges?: (content: string, changes: XmlFileChangeMap) => void;
}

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

export const preloadToolLogic = (): Promise<unknown> =>
  Promise.all(
    TOOL_DEFS.filter((def) => def.loadLogic).map((def) => loadToolLogic(def.id)),
  );

export const getAllToolLogic = (): ToolLogic[] => Array.from(cache.values());

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** Re-render khi có module logic mới được import động xong — dùng làm dependency cho useMemo. */
export const useToolLogicVersion = (): number => {
  void preloadToolLogic();
  return useSyncExternalStore(subscribe, () => version);
};

export const isFileMutationTool = (name: string): boolean =>
  !!getToolLogic(name)?.isFileMutation;
void preloadToolLogic();
