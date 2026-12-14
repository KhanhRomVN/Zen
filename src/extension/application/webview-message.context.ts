import * as vscode from "vscode";
import type { WebviewMessage } from "../../contracts/webview-to-host.messages";
import type { WebviewToHostCommand } from "../../contracts/webview-to-host.messages";

export interface WebviewMessageContext<
  TCommand extends WebviewToHostCommand = WebviewToHostCommand,
> {
  message: WebviewMessage<TCommand>;
  webviewView: vscode.WebviewView;
}

export type WebviewCommandHandler<
  TCommand extends WebviewToHostCommand = WebviewToHostCommand,
> = (ctx: WebviewMessageContext<TCommand>) => unknown | Promise<unknown>;