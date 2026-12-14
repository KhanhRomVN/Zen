import { normalizeLegacyResponse } from "../../../../contracts/message-envelope.types";
import type {
  Dispose,
  LegacyResponseMessage,
  RequestOptions,
} from "../../../../contracts/message-envelope.types";
import type {
  WebviewResponse,
  WebviewRequestCommand,
} from "../../../../contracts/host-to-webview.messages";
import type {
  HostEventPayloadMap,
  HostToWebviewEvent,
} from "../../../../contracts/host-to-webview.messages";
import type {
  HostNavigationCommand,
  HostNavigationPayloadMap,
} from "../../../../contracts/host-to-webview.messages";
import type {
  WebviewOutboundCommand,
  WebviewOutboundMessage,
  WebviewOutboundPayload,
  WebviewPayload,
} from "../../../../contracts/webview-to-host.messages";

interface VSCodeAPI {
  postMessage(message: unknown): void;
  getState(): unknown;
  setState(state: unknown): void;
}

declare global {
  interface Window {
    acquireVsCodeApi?(): VSCodeAPI;
  }
}

// Index `any` — upgrade path: thay bằng WebviewResponse<C> khi các caller của messageDispatcher.register chuyển sang bridge.request
export interface HostInboundMessage extends LegacyResponseMessage {
  command?: string;
  type?: string;
  [field: string]: any;
}

type MessageHandler = (data: HostInboundMessage) => boolean | void;

type PayloadArgs<TCommand extends WebviewOutboundCommand> =
  Record<never, never> extends WebviewOutboundPayload<TCommand>
    ? [payload?: WebviewOutboundPayload<TCommand>]
    : [payload: WebviewOutboundPayload<TCommand>];

export class HostRequestError extends Error {
  public readonly command: string;

  constructor(command: string, message: string) {
    super(message);
    this.name = "HostRequestError";
    this.command = command;
  }
}

const normalizeHostError = (error: unknown): string => {
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
};

class MessageDispatcher {
  private handlers = new Map<string, MessageHandler>();
  private started = false;

  private start() {
    if (this.started) return;
    this.started = true;
    window.addEventListener("message", (event: MessageEvent) => {
      const msg = event.data;
      if (!msg?.requestId) return;
      const handler = this.handlers.get(msg.requestId);
      if (!handler) return;
      const keepAlive = handler(msg);
      if (!keepAlive) {
        this.handlers.delete(msg.requestId);
      }
    });
  }

  public register(
    requestId: string,
    handler: MessageHandler,
    timeoutMs: number,
    onTimeout: () => void,
  ): Dispose {
    this.start();
    const timer = setTimeout(() => {
      this.handlers.delete(requestId);
      onTimeout();
    }, timeoutMs);
    this.handlers.set(requestId, (msg) => {
      const keepAlive = handler(msg);
      if (!keepAlive) {
        clearTimeout(timer);
      }
      return keepAlive;
    });
    return () => {
      clearTimeout(timer);
      this.handlers.delete(requestId);
    };
  }
}

export const messageDispatcher = new MessageDispatcher();

let requestSequence = 0;

const fallbackApi: VSCodeAPI = {
  postMessage: () => {},
  getState: () => ({}),
  setState: () => {},
};

class VSCodeWebviewBridge {
  private api: VSCodeAPI;

  constructor() {
    this.api = this.resolveApi();
  }

  private resolveApi(): VSCodeAPI {
    return window.acquireVsCodeApi ? window.acquireVsCodeApi() : fallbackApi;
  }

  private dispatch(message: unknown): void {
    if (this.api === fallbackApi) {
      this.api = this.resolveApi();
    }
    this.api.postMessage(message);
  }

  public postMessage = (message: WebviewOutboundMessage): void => {
    this.dispatch(message);
  };

  public send = <TCommand extends WebviewOutboundCommand>(
    command: TCommand,
    ...args: PayloadArgs<TCommand>
  ): void => {
    const [payload] = args;
    this.dispatch({ command, ...(payload as object | undefined) });
  };

  public request = <TCommand extends WebviewRequestCommand>(
    command: TCommand,
    payload?: WebviewPayload<TCommand>,
    options: RequestOptions = {},
  ): Promise<WebviewResponse<TCommand>> => {
    const { timeoutMs = 5000 } = options;
    return new Promise<WebviewResponse<TCommand>>((resolve, reject) => {
      const requestId = `${command}-${++requestSequence}-${Date.now()}`;
      messageDispatcher.register(
        requestId,
        (msg) => {
          const response = normalizeLegacyResponse(msg);
          if (!response.ok) {
            reject(new HostRequestError(command, normalizeHostError(msg.error)));
          } else {
            resolve(msg as WebviewResponse<TCommand>);
          }
        },
        timeoutMs,
        () => reject(new HostRequestError(command, `${command} timeout`)),
      );
      this.dispatch({ command, requestId, ...(payload as object | undefined) });
    });
  };

  public addMessageListener = (
    listener: (event: MessageEvent) => void,
  ): void => {
    window.addEventListener("message", listener);
  };

  public removeMessageListener = (
    listener: (event: MessageEvent) => void,
  ): void => {
    window.removeEventListener("message", listener);
  };

  public onHostNavigation = <TCommand extends HostNavigationCommand>(
    command: TCommand,
    listener: (
      msg: { command: TCommand } & HostNavigationPayloadMap[TCommand],
    ) => void,
  ): Dispose => {
    const handler = (e: MessageEvent) => {
      const msg = e.data;
      if (msg && msg.command === command) {
        listener(
          msg as { command: TCommand } & HostNavigationPayloadMap[TCommand],
        );
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  };

  public onHostEvent = <TEvent extends HostToWebviewEvent>(
    event: TEvent,
    listener: (msg: { command: TEvent } & HostEventPayloadMap[TEvent]) => void,
  ): Dispose => {
    const handler = (e: MessageEvent) => {
      const msg = e.data;
      if (msg && msg.command === event) {
        listener(msg as { command: TEvent } & HostEventPayloadMap[TEvent]);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  };

  public onEvent = <TMessage extends object = HostInboundMessage>(
    event: string,
    listener: (msg: TMessage) => void,
  ): Dispose => {
    const handler = (e: MessageEvent) => {
      const msg = e.data;
      if (msg && (msg.command === event || msg.type === event)) {
        listener(msg as TMessage);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  };
}

export const vscodeBridge = new VSCodeWebviewBridge();