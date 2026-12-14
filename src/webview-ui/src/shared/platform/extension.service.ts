import { vscodeBridge, messageDispatcher } from "./vscode-webview-bridge.service";
import { vscodeWebviewStorage } from "./vscode-webview-storage.adapter";
import { extensionHostApi } from "../api/extension-host.api";

export type { HostInboundMessage } from "./vscode-webview-bridge.service";
export { messageDispatcher };

export const extensionService = {
  postMessage: vscodeBridge.postMessage,
  send: vscodeBridge.send,
  request: vscodeBridge.request,
  onEvent: vscodeBridge.onEvent,
  onHostEvent: vscodeBridge.onHostEvent,
  onHostNavigation: vscodeBridge.onHostNavigation,
  addMessageListener: vscodeBridge.addMessageListener,
  removeMessageListener: vscodeBridge.removeMessageListener,
  getStorage: () => vscodeWebviewStorage,
  ...extensionHostApi,
};