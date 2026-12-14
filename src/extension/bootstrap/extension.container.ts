import * as vscode from "vscode";
import { GlobalStorageManager } from "../infrastructure/storage/global-storage.adapter";
import { ChatViewProvider } from "../providers/chat-view.provider";

export interface ExtensionContainer {
  storageManager: GlobalStorageManager;
  provider: ChatViewProvider;
}

export const createExtensionContainer = async (
  extContext: vscode.ExtensionContext,
): Promise<ExtensionContainer> => {
  const storageManager = new GlobalStorageManager(extContext);
  await storageManager.initialize();
  await storageManager.migrateFromGlobalState();

  const provider = new ChatViewProvider(
    extContext.extensionUri,
    storageManager,
    extContext,
  );
  provider.getTerminalManager().closeAll();

  return { storageManager, provider };
};