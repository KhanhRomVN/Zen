import * as vscode from "vscode";
import { isKnownWebviewCommand } from "../../contracts/webview-to-host.messages";
import type { WebviewToHostCommand } from "../../contracts/webview-to-host.messages";
import type { WebviewMessage } from "../../contracts/webview-to-host.messages";
import { CheckpointManager } from "../infrastructure/managers/checkpoint.manager";
import { ThemeHandler } from "../handlers/system/theme.handler";
import {
  WebviewCommandRegistry,
  WebviewMessageDeps,
  createWebviewMessageRegistry,
} from "./webview-message.registry";
import type { WebviewCommandHandler } from "./webview-message.context";

type RawWebviewMessage = Record<string, unknown>;

const isRecord = (value: unknown): value is RawWebviewMessage =>
  typeof value === "object" && value !== null;

const readString = (value: unknown): string | undefined =>
  typeof value === "string" && value ? value : undefined;

type ParsedWebviewMessage =
  | { ok: true; message: WebviewMessage }
  | { ok: false; error: string };

const REQUIRED_STRING_FIELDS: {
  [C in WebviewToHostCommand]?: readonly string[];
} = {
  openExternalUrl: ["url"],
  runCommand: ["commandText"],
  deleteFile: ["file_path"],
  writeFile: ["content"],
  showError: ["message"],
  showInformation: ["message"],
  showWarning: ["message"],
  terminalInput: ["terminalId", "data"],
  exportAccounts: ["fileName", "content"],


  storageGet: ["key"],
  storageSet: ["key", "value"],
  storageDelete: ["key"],
};

const parseWebviewMessage = (raw: RawWebviewMessage): ParsedWebviewMessage => {
  const command = raw.command;
  if (!isKnownWebviewCommand(command)) {
    return { ok: false, error: `Unsupported command: ${String(command)}` };
  }
  const missing = (REQUIRED_STRING_FIELDS[command] ?? []).filter(
    (field) => typeof raw[field] !== "string",
  );
  if (missing.length > 0) {
    return {
      ok: false,
      error: `Invalid payload for ${command}: ${missing.join(", ")}`,
    };
  }
  return { ok: true, message: raw as unknown as WebviewMessage };
};

export class WebviewMessageRouter {
  private readonly handlers: WebviewCommandRegistry;
  private readonly themeHandler: ThemeHandler;

  constructor(deps: WebviewMessageDeps) {
    const { handlers, themeHandler } = createWebviewMessageRegistry(deps);
    this.handlers = handlers;
    this.themeHandler = themeHandler;
  }

  public async handleMessage(
    message: unknown,
    webviewView: vscode.WebviewView,
  ): Promise<void> {
    if (!isRecord(message)) {
      console.error("[WebviewMessageRouter] Ignored non-object message");
      return;
    }

    const activeConversationId =
      readString(message.conversationId) ?? readString(message.chatUuid);
    if (activeConversationId) {
      CheckpointManager.getInstance().setActiveConversationId(
        activeConversationId,
      );
    }

    try {
      const parsed = parseWebviewMessage(message);
      if (!parsed.ok) {
        this.replyError(message, webviewView, parsed.error);
        return;
      }
      const handler = this.handlers[
        parsed.message.command
      ] as WebviewCommandHandler;
      await handler({ message: parsed.message, webviewView });
    } catch (error) {
      console.error("[WebviewMessageRouter] handleMessage error:", error);
      this.replyError(
        message,
        webviewView,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  public async updateTheme(webview: vscode.Webview) {
    await this.themeHandler.updateTheme(webview);
  }

  private replyError(
    message: RawWebviewMessage,
    webviewView: vscode.WebviewView,
    error: string,
  ): void {
    const action = isRecord(message.action) ? message.action : undefined;
    const requestId = readString(message.requestId) ?? readString(action?.requestId);
    if (!requestId) {
      console.error("[WebviewMessageRouter] Dropped error (no requestId):", error);
      return;
    }
    webviewView.webview.postMessage({ requestId, error });
  }
}