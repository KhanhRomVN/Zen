/**
 * ------------------------------------------------------------------
 * Storage Handler
 * ------------------------------------------------------------------
 * Xử lý thao tác storage (get/set/delete/list) với cơ chế
 * workspace-scoped keys — tự động thêm prefix hash workspace để cô
 * lập dữ liệu giữa các dự án.
 *
 * Main functions:
 * - handleStorageOperation() : Điều phối các lệnh storageGet/Set/Delete/List,
 *                              tự động resolve key theo workspace
 * - getWorkspacePrefix()     : Tạo hash ổn định cho workspace root hiện tại
 * - resolveKey()             : Resolve key, thêm prefix cho workspace-scoped keys
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Node ──
import * as crypto from "crypto";

// ── VSCode ──
import * as vscode from "vscode";

// ── Local ──
import { findAIWeb2API } from "../system/aiweb2api.discovery";

// ── Storage ──
import { GlobalStorageManager } from "../../infrastructure/storage/global-storage.adapter";

// ─── Constants ──────────────────────────────────────────────────────────
/**
 * Keys scoped per-workspace.
 * Khi webview đọc/ghi các key này, StorageHandler tự động thêm prefix
 * hash của workspace root để mỗi workspace có dữ liệu riêng biệt.
 */
const WORKSPACE_SCOPED_KEYS = new Set(["zen_permission_mode"]);

// ─── Class ──────────────────────────────────────────────────────────────
export class StorageHandler {
  constructor(private storageManager: GlobalStorageManager | undefined) {}

  /**
   * Returns a stable short hash for the current workspace root path.
   * Returns empty string when no workspace is open (falls back to global).
   */
  private getWorkspacePrefix(): string {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) return "";
    const hash = crypto
      .createHash("md5")
      .update(folder.uri.fsPath)
      .digest("hex")
      .slice(0, 8);
    return `ws_${hash}__`;
  }

  /**
   * Resolves the actual storage key, adding a workspace prefix for
   * workspace-scoped keys so each workspace stores its own value.
   */
  private resolveKey(key: string): string {
    if (WORKSPACE_SCOPED_KEYS.has(key)) {
      const prefix = this.getWorkspacePrefix();
      return prefix ? `${prefix}${key}` : key;
    }
    return key;
  }

  public async handleStorageOperation(
    message: any,
    webviewView: vscode.WebviewView,
  ) {
    if (!this.storageManager) {
      webviewView.webview.postMessage({
        command: `${message.command}Response`,
        requestId: message.requestId,
        error: "Storage manager not initialized",
      });
      return;
    }

    try {
      let result: any;
      const { command, requestId, key, value } = message;

      if (command === "storageGet") {
        const resolvedKey = this.resolveKey(key);
        result = await this.storageManager.get(resolvedKey);
        // URL local đi theo port ngẫu nhiên của AIWeb2API; URL remote giữ nguyên
        if (key === "backend-api-url" && (!result || /\/\/(localhost|127\.0\.0\.1)[:\/]/.test(result))) {
          const running = await findAIWeb2API().catch(() => null);
          if (running) result = `http://localhost:${running.port}`;
        }
        webviewView.webview.postMessage({
          command: "storageGetResponse",
          requestId,
          key,
          value: result,
        });
      } else if (command === "storageSet") {
        const resolvedKey = this.resolveKey(key);
        await this.storageManager.set(resolvedKey, value);
        webviewView.webview.postMessage({
          command: "storageSetResponse",
          requestId,
          success: true,
        });
      } else if (command === "storageDelete") {
        const resolvedKey = this.resolveKey(key);
        await this.storageManager.delete(resolvedKey);
        webviewView.webview.postMessage({
          command: "storageDeleteResponse",
          requestId,
          success: true,
        });
      } else if (command === "storageList") {
        // For list operations, return logical keys (strip workspace prefix)
        const wsPrefix = this.getWorkspacePrefix();
        const rawKeys = await this.storageManager.list(message.prefix);
        const keys = rawKeys.map((k) =>
          wsPrefix && k.startsWith(wsPrefix) ? k.slice(wsPrefix.length) : k,
        );
        webviewView.webview.postMessage({
          command: "storageListResponse",
          requestId,
          keys,
        });
      }
    } catch (e: any) {
      webviewView.webview.postMessage({
        command: `${message.command}Response`,
        requestId: message.requestId,
        error: e.message,
      });
    }
  }
}
