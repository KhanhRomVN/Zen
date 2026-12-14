import type { ExecutorContext } from '../types/executor.types';
import { getExecutor } from '../executors';
import { extensionService, messageDispatcher } from '@/shared/platform/extension.service';
import { MCP_TOOLS } from './mcp-tool-defs';
import { getActiveMcpToolNames } from './mcp-tool-sets';
import { TOOL_REGISTRY } from "@/features/chat/tools/tool.registry";

const API_PREFIX = '/v1/mcp';
const TOOL_TIMEOUT_MS = 120000;
const BRIDGE_CLIENT_ID_KEY = 'zen-mcp-bridge-client-id';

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

const post = async (apiUrl: string, path: string, body: unknown): Promise<Response> => {
  try {
    const res = await fetch(`${apiUrl}${API_PREFIX}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res;
  } catch (err) {
    console.error('[DEBUG][McpBridge] POST failed:', path, errMsg(err));
    throw err;
  }
};

const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e));


const buildContext = (): ExecutorContext => ({
  setToolOutputs: () => {},
  getToolTimeout: () => TOOL_TIMEOUT_MS,
  extensionService,
  messageDispatcher,
});

const watchCommand = (
  actionId: string,
  command: string,
  resolvers: Map<string, (result: string | null) => void>,
): (() => void) => {
  let terminalId: string | undefined;
  let buffer = '';

  const finish = (error?: string, output: string = buffer) => {
    const header = `Output: [run_command for '${command}']${error ? ` Error - ${error}` : ''}`;
    resolvers.get(actionId)?.(`${header}\n\`\`\`\n${output.trim()}\n\`\`\``);
    resolvers.delete(actionId);
  };

  const onMessage = (event: MessageEvent) => {
    const msg = event.data;
    if (msg.command === 'terminalOutput') {
      if (terminalId && msg.terminalId === terminalId) buffer += msg.data;
      return;
    }
    if (msg.actionId !== actionId) return;
    if (msg.command === 'runCommandResult') {
      terminalId = msg.terminalId;
      if (msg.error) finish(msg.error);
    } else if (msg.command === 'dangerousCommandDetected') {
      finish(`Command blocked: ${msg.reason}`);
    } else if (msg.command === 'commandExecuted') {
      if (msg.terminalId) {
        extensionService.postMessage({ command: 'closeTerminal', terminalId: msg.terminalId });
      }
      finish(msg.error, (msg.output || '').length > buffer.length ? msg.output : buffer);
    }
  };

  extensionService.addMessageListener(onMessage);
  // Trả output tạm trước khi gateway timeout (120s); terminal vẫn tiếp tục chạy
  const timer = setTimeout(
    () => finish(`Command still running after ${(TOOL_TIMEOUT_MS - 10000) / 1000}s`),
    TOOL_TIMEOUT_MS - 10000,
  );
  return () => {
    clearTimeout(timer);
    extensionService.removeMessageListener(onMessage);
  };
};

const handleCall = async (apiUrl: string, data: any): Promise<void> => {
  const { call_id: callId, scope, name, arguments: args } = data ?? {};
  // Debug log - có thể xóa sau khi fix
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
    // ASSUMED: run_command cần các map dependency riêng cho mỗi lần gọi MCP
    const resolvers = new Map<string, (result: string | null) => void>();
    const executor = await getExecutor(name, resolvers, new Map(), new Map());
    if (!executor) throw new Error(`no executor for tool '${name}'`);
    const actionId = `mcp-${callId}`;
    const stopWatching =
      name === TOOL_REGISTRY.runCommand.id ? watchCommand(actionId, args?.command, resolvers) : undefined;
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
    await post(apiUrl, 'bridge/results', { call_id: callId, output: output ?? '' });
  } catch (err) {
    await post(apiUrl, 'bridge/results', { call_id: callId, error: errMsg(err) });
  }
};

export const registerMcpScopes = async (apiUrl: string): Promise<void> => {
  if (!conversationScope) {
    return;
  }
  const allowed = getActiveMcpToolNames();
  const tools = MCP_TOOLS.filter((t) => allowed.includes(t.name));
  try {
    await post(apiUrl, 'tools', {
      scope: conversationScope,
      tools,
      client_id: getBridgeClientId(),
    });
  } catch (err) {
    console.error('[McpBridge] register failed', { scope: conversationScope, error: errMsg(err) });
  }
};

export const stopMcpBridge = (): void => {
  source?.close();
  source = null;
  bridgeApiUrl = null;
};

export const startMcpBridge = async (apiUrl: string): Promise<void> => {
  if (source && bridgeApiUrl === apiUrl && source.readyState !== EventSource.CLOSED) {
    await registerMcpScopes(apiUrl);
    return;
  }
  stopMcpBridge();
  bridgeApiUrl = apiUrl;
  const es = new EventSource(
    `${apiUrl}${API_PREFIX}/bridge/events?client_id=${encodeURIComponent(getBridgeClientId())}`,
  );
  source = es;
  es.addEventListener('open', () => {
    void registerMcpScopes(apiUrl);
  });
  es.addEventListener('call', (ev) => {
    void handleCall(apiUrl, JSON.parse((ev as MessageEvent).data));
  });
  es.addEventListener('error', () => console.error('[McpBridge] SSE error (auto-retry)'));
  await registerMcpScopes(apiUrl);
};
