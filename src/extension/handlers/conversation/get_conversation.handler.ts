/**
 * ------------------------------------------------------------------
 * Get Conversation Handler
 * ------------------------------------------------------------------
 * Đọc nội dung một cuộc hội thoại từ file JSON, hỗ trợ fallback
 * search trong thư mục projects.
 *
 * Main functions:
 * - handleGetConversation() : Đọc nội dung một cuộc hội thoại từ file JSON
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Node ──
import * as fs from 'fs';
import * as path from 'path';

// ── VSCode ──
import * as vscode from 'vscode';

// ── Services ──
import { PathService } from '../../infrastructure/filesystem/path.service';

// ── Storage ──
import { GlobalStorageManager } from '../../infrastructure/storage/global-storage.adapter';

// ── Utils ──
import { migrateConversationIfNeeded } from '../../shared/utils/conversationMigration';

import { fromDiskConversation } from '../../shared/utils/conversationFormat';

// ─── Class ──────────────────────────────────────────────────────────────
export class GetConversationHandler {
  private pathService: PathService;

  constructor(private storageManager?: GlobalStorageManager) {
    this.pathService = PathService.getInstance();
  }

  private getContextRoot(): string {
    return this.pathService.getContextRoot();
  }

  private getProjectContextDir(workspaceFolderPath: string): string {
    return this.pathService.getProjectContextDir(workspaceFolderPath);
  }

  private async postConversation(webviewView: vscode.WebviewView, message: any, raw: any) {
    const { conversationId } = message;
    const data = fromDiskConversation(raw);
    data.toolOutputs ??=
      (await this.storageManager?.getToolOutputsForConversation(conversationId)) ?? undefined;
    webviewView.webview.postMessage({
      command: 'conversationResult',
      requestId: message.requestId,
      data: { ...data, conversationId },
    });
  }

  public async handleGetConversation(message: any, webviewView: vscode.WebviewView) {
    try {
      const workspaceFolder = vscode.workspace.workspaceFolders?.[0];

      if (!workspaceFolder) {
        return;
      }
      const { conversationId } = message;

      // Migrate lazy nếu cần, lấy đường dẫn hiện hành
      const logPath = await migrateConversationIfNeeded(workspaceFolder.uri.fsPath, conversationId);

      const exists = fs.existsSync(logPath);

      if (!exists) {
        const contextRoot = this.getContextRoot();
        const projectsDir = path.join(contextRoot, 'projects');
        try {
          const projectDirs = await fs.promises.readdir(projectsDir);
          for (const dir of projectDirs) {
            // Cấu trúc mới: {projectHash}/{conversationId}/{conversationId}.json
            const candidate = path.join(projectsDir, dir, conversationId, `${conversationId}.json`);
            if (fs.existsSync(candidate)) {
              const content = await fs.promises.readFile(candidate, 'utf-8');
              await this.postConversation(webviewView, message, JSON.parse(content));
              return;
            }
          }
        } catch (searchErr) {
          console.error(`[GetConversationHandler] fallback search error:`, searchErr);
        }
        console.error(`[GetConversationHandler] ❌ File not found anywhere: ${logPath}`);
        throw new Error(`File not found: ${logPath}`);
      }

      const content = await fs.promises.readFile(logPath, 'utf-8');
      await this.postConversation(webviewView, message, JSON.parse(content));
    } catch (error: any) {
      console.error(`[GetConversationHandler] ❌ Error loading conversation:`, error);
      webviewView.webview.postMessage({
        command: 'conversationResult',
        requestId: message.requestId,
        error: String(error),
      });
    }
  }
}
