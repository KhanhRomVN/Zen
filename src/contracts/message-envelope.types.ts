export interface WebviewRequest<
  TCommand extends string = string,
  TPayload = unknown,
> {
  command: TCommand;
  requestId: string;
  payload: TPayload;
}

export interface HostErrorInfo {
  message: string;
  code?: string;
}

export type HostResponse<TData = unknown> =
  | { type: "response"; requestId: string; ok: true; data: TData }
  | { type: "response"; requestId: string; ok: false; error: HostErrorInfo };

export interface HostEvent<TEvent extends string = string, TPayload = unknown> {
  type: "event";
  event: TEvent;
  payload: TPayload;
}

export interface LegacyRequestMessage {
  command: string;
  requestId: string;
  [field: string]: unknown;
}

export interface LegacyResponseMessage {
  requestId: string;
  error?: string;
  [field: string]: unknown;
}

export const normalizeLegacyResponse = (
  message: LegacyResponseMessage,
): HostResponse<LegacyResponseMessage> =>
  message.error
    ? {
        type: "response",
        requestId: message.requestId,
        ok: false,
        error: { message: String(message.error) },
      }
    : {
        type: "response",
        requestId: message.requestId,
        ok: true,
        data: message,
      };

export interface RequestOptions {
  timeoutMs?: number;
}

export type Dispose = () => void;
