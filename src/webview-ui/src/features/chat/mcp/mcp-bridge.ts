/**
 * ------------------------------------------------------------------
 * MCP Bridge
 * ------------------------------------------------------------------
 * Cầu nối giữa MCP gateway và tool của webview: đăng ký tool theo scope,
 * nhận lệnh gọi qua SSE, chạy executor và gửi kết quả về gateway.
 *
 * Main functions:
 * - setMcpConversationScope() : Đặt scope project được phép gọi
 * - registerMcpScopes()       : Đăng ký danh sách tool lên gateway
 * - startMcpBridge()          : Mở kết nối SSE
 * - stopMcpBridge()           : Đóng kết nối SSE
 * ------------------------------------------------------------------
 */

import { getToolDef } from "../registries/tool_catalog";
import type { ExecutorContext } from "../types/tool/executor.types";
import { getToolExecutor } from "../services/tool_loader.service";
import {
  extensionService,
  messageDispatcher,
} from "@/shared/platform/extension.service";
import { MCP_TOOLS } from "../registries/tool_catalog";
import { getActiveMcpToolNames } from "./mcp-tool-sets";
import { MCP_ACTION_PREFIX } from "./mcp-action-id";

const API_PREFIX = "/v1/mcp";
const TOOL_TIMEOUT_MS = 120000;
const BRIDGE_CLIENT_ID_KEY = "zen-mcp-bridge-client-id";

let source: EventSource | null = null;
let bridgeApiUrl: string | null = null;
let conversationScope: string | null = null;

export const setMcpConversationScope = (scope: string | null): void => {
  conversationScope = scope;
};

const getBridgeClientId = (): string => {
  try {
    let id = sessionStorage.getItem(BRIDGE_CLIENT_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(BRIDGE_CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return `zen-mcp-${Date.now()}`;
  }
};

class McpTransportError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
    readonly body: string,
  ) {
    super(`MCP ${path} failed: HTTP ${status}${body ? ` - ${body}` : ""}`);
    this.name = "McpTransportError";
  }
}

const post = async (
  apiUrl: string,
  path: string,
  body: unknown,
): Promise<Response> => {
  const res = await fetch(`${apiUrl}${API_PREFIX}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = (await res.text().catch(() => "")).slice(0, 200);
    throw new McpTransportError(path, res.status, text);
  }
  return res;
};

const errMsg = (e: unknown): string =>
  e instanceof Error ? e.message : String(e);

const buildContext = (): ExecutorContext => ({
  setToolOutputs: () => {},
  getToolTimeout: () => TOOL_TIMEOUT_MS,
  extensionService,
  messageDispatcher,
});

const watchCommand = (
  toolName: string,
  actionId: string,
  command: string,
  resolvers: Map<string, (result: string | null) => void>,
): (() => void) => {
  let terminalId: string | undefined;
  let buffer = "";
  let closed = false;

  const closeTerminalOnce = (id?: string) => {
    if (!id || closed) return;
    closed = true;
    extensionService.postMessage({ command: "closeTerminal", terminalId: id });
  };

  const finish = (error?: string, output: string = buffer) => {
    const header = `Output: [${toolName} for '${command}']${error ? ` Error - ${error}` : ""}`;
    resolvers.get(actionId)?.(`${header}\n\`\`\`\n${output.trim()}\n\`\`\``);
    resolvers.delete(actionId);
  };

  const onMessage = (event: MessageEvent) => {
    const msg = event.data ?? {};
    if (msg.command === "terminalOutput") {
      if (terminalId && msg.terminalId === terminalId) buffer += msg.data;
      return;
    }
    if (msg.actionId !== actionId) return;
    if (msg.command === "runCommandResult") {
      terminalId = msg.terminalId;
      if (msg.error) {
        closeTerminalOnce(terminalId);
        finish(msg.error);
      }
    } else if (msg.command === "commandExecuted") {
      closeTerminalOnce(msg.terminalId);
      finish(
        msg.error,
        (msg.output || "").length > buffer.length ? msg.output : buffer,
      );
    }
  };

  extensionService.addMessageListener(onMessage);
  // Command one-shot: hết thời gian thì kill terminal rồi trả output đã có trước khi gateway timeout (120s)
  const timer = setTimeout(() => {
    const canTerminate = !!terminalId;
    closeTerminalOnce(terminalId);
    const seconds = (TOOL_TIMEOUT_MS - 10000) / 1000;
    finish(
      canTerminate
        ? `Command timed out after ${seconds}s and was terminated`
        : `Command timed out after ${seconds}s before its terminal was known; it may still be running`,
    );
  }, TOOL_TIMEOUT_MS - 10000);
  return () => {
    clearTimeout(timer);
    extensionService.removeMessageListener(onMessage);
  };
};

const handleCall = async (apiUrl: string, data: any): Promise<void> => {
  const { call_id: callId, scope, name, arguments: args } = data ?? {};
  let result: { output: string } | { error: string };
  try {
    if (!MCP_TOOLS.some((t) => t.name === name)) {
      throw new Error(`tool '${name}' is not exposed`);
    }
    if (!getActiveMcpToolNames().includes(name)) {
      throw new Error(`tool '${name}' is not available in the current mode`);
    }
    if (!scope || scope !== conversationScope) {
      throw new Error(`project not found for scope: ${scope}`);
    }
    // ASSUMED: tool streaming cần các map dependency riêng cho mỗi lần gọi MCP
    const resolvers = new Map<string, (result: string | null) => void>();
    const executor = await getToolExecutor(name, {
      pendingToolResolvers: resolvers,
      commandStartTimes: new Map(),
      earlyCommandResults: new Map(),
    });
    if (!executor) throw new Error(`no executor for tool '${name}'`);
    const actionId = `${MCP_ACTION_PREFIX}${callId}`;
    const stopWatching = getToolDef(name)?.streamsOutput
      ? watchCommand(name, actionId, args?.command, resolvers)
      : undefined;
    let output: string | null;
    try {
      output = await executor.execute(
        { type: name, params: args ?? {}, actionId } as any,
        buildContext(),
        { bypassIgnore: false },
      );
    } finally {
      stopWatching?.();
    }
    result = { output: output ?? "" };
  } catch (err) {
    result = { error: errMsg(err) };
  }
  try {
    await post(apiUrl, "bridge/results", { call_id: callId, ...result });
  } catch (err) {
    console.error("[McpBridge] deliver result failed", {
      callId,
      error: errMsg(err),
    });
  }
};

export const registerMcpScopes = async (apiUrl: string): Promise<void> => {
  if (!conversationScope) {
    return;
  }
  const allowed = getActiveMcpToolNames();
  const tools = MCP_TOOLS.filter((t) => allowed.includes(t.name));
  try {
    await post(apiUrl, "tools", {
      scope: conversationScope,
      tools,
      client_id: getBridgeClientId(),
    });
  } catch (err) {
    console.error("[McpBridge] register failed", {
      scope: conversationScope,
      error: errMsg(err),
    });
  }
};

export const stopMcpBridge = (): void => {
  source?.close();
  source = null;
  bridgeApiUrl = null;
};

export const startMcpBridge = async (apiUrl: string): Promise<void> => {
  if (
    source &&
    bridgeApiUrl === apiUrl &&
    source.readyState !== EventSource.CLOSED
  ) {
    await registerMcpScopes(apiUrl);
    return;
  }
  stopMcpBridge();
  bridgeApiUrl = apiUrl;
  const es = new EventSource(
    `${apiUrl}${API_PREFIX}/bridge/events?client_id=${encodeURIComponent(getBridgeClientId())}`,
  );
  source = es;
  es.addEventListener("open", () => {
    void registerMcpScopes(apiUrl);
  });
  es.addEventListener("call", (ev) => {
    let data: any;
    try {
      data = JSON.parse((ev as MessageEvent).data);
    } catch (err) {
      // Không có call_id đọc được nên không thể trả lỗi về gateway
      console.error("[McpBridge] invalid call payload", { error: errMsg(err) });
      return;
    }
    void handleCall(apiUrl, data);
  });
  es.addEventListener("error", () =>
    console.error("[McpBridge] SSE error (auto-retry)"),
  );
  await registerMcpScopes(apiUrl);
};
