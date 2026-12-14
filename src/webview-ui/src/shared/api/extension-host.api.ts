import type { WebviewResponse } from "../../../../contracts/host-to-webview.messages";
import { vscodeBridge } from "../platform/vscode-webview-bridge.service";


export const extensionHostApi = {
  getSystemInfo: (): Promise<WebviewResponse<"getSystemInfo">> =>
    vscodeBridge.request("getSystemInfo"),

};