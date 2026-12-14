import { vscodeBridge } from "./vscode-webview-bridge.service";

export const vscodeWebviewStorage = {
  get: async (key: string): Promise<{ key: string; value: string } | null> => {
    const msg = await vscodeBridge.request("storageGet", { key });
    return typeof msg.value === "string" && msg.value
      ? { key, value: msg.value }
      : null;
  },
  set: async (key: string, value: string) => {
    await vscodeBridge.request("storageSet", { key, value });
    return { key, value };
  },
  delete: async (key: string) => {
    await vscodeBridge.request("storageDelete", { key });
    return { key, deleted: true };
  },
  list: async (prefix?: string) => {
    const msg = await vscodeBridge.request("storageList", { prefix });
    return { keys: msg.keys || [] };
  },
};