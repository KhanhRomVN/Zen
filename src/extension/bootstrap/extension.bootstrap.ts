import * as vscode from "vscode";
import type { HostPlainNavigationCommand } from "../../contracts/host-to-webview.messages";
import { ChatViewProvider } from "../providers/chat-view.provider";
import { DiffProvider } from "../providers/diff.provider";
import {
  ExtensionContainer,
  createExtensionContainer,
} from "./extension.container";

let container: ExtensionContainer | null = null;

const WEBVIEW_COMMANDS: ReadonlyArray<[string, HostPlainNavigationCommand]> = [
  ["zen.settings", "showSettings"],
  ["zen.history", "showHistory"],
  ["zen.openAccounts", "showAccounts"],
  ["zen.marketplace", "showMarketplace"],
  ["zen.newChat", "newChat"],
  ["zen.refreshProjectStructure", "refreshProjectStructure"],
];

const registerCommands = (
  extContext: vscode.ExtensionContext,
  provider: ChatViewProvider,
) => {
  const disposables: vscode.Disposable[] = [
    vscode.commands.registerCommand("zen.openChat", () => {
      vscode.commands.executeCommand("workbench.view.extension.zen-container");
    }),
    ...WEBVIEW_COMMANDS.map(([commandId, webviewCommand]) =>
      vscode.commands.registerCommand(commandId, () => {
        provider.postMessageToWebview({ command: webviewCommand });
      }),
    ),
    vscode.commands.registerCommand("zen.clearOldStorage", async () => {
      try {
        vscode.window.showInformationMessage(
          "Zen: no legacy storage to clear.",
        );
      } catch (error) {
        vscode.window.showErrorMessage(
          `Failed to clear storage: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }),
    vscode.commands.registerCommand(
      "zen.addToContext",
      async (uri?: vscode.Uri, uris?: vscode.Uri[]) => {
        const activeUri = vscode.window.activeTextEditor?.document.uri;
        const selectedUris =
          uris && uris.length > 0
            ? uris
            : uri
              ? [uri]
              : activeUri
                ? [activeUri]
                : [];
        const items: { path: string; type: "file" | "folder" }[] = [];
        for (const selectedUri of selectedUris) {
          try {
            const stat = await vscode.workspace.fs.stat(selectedUri);
            items.push({
              path: vscode.workspace
                .asRelativePath(selectedUri, false)
                .replace(/\\/g, "/"),
              type: stat.type & vscode.FileType.Directory ? "folder" : "file",
            });
          } catch (e) {}
        }
        if (items.length > 0) {
          provider.postMessageToWebview({ command: "addMention", items });
        }
      },
    ),
  ];
  extContext.subscriptions.push(...disposables);
};

export const activateExtension = async (
  extContext: vscode.ExtensionContext,
) => {
  container = await createExtensionContainer(extContext);
  const { provider } = container;

  extContext.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      ChatViewProvider.viewType,
      provider,
    ),
    DiffProvider.register(extContext),
  );

  registerCommands(extContext, provider);
};

export const deactivateExtension = () => {
  container?.provider.getTerminalManager().dispose();
  container = null;
};