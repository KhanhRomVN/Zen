import * as vscode from "vscode";
import {
  activateExtension,
  deactivateExtension,
} from "./extension/bootstrap/extension.bootstrap";

export async function activate(extContext: vscode.ExtensionContext) {
  await activateExtension(extContext);
}

export function deactivate() {
  deactivateExtension();
}