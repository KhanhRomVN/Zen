/**
 * ------------------------------------------------------------------
 * MCP Install Handler
 * ------------------------------------------------------------------
 * Quản lý MCP server đã cài của Zen trong `~/.khanhromvn-zen/mcp/`.
 *
 * - servers/{slug}.json : metadata + cấu hình server (serverConfig, values)
 * - mcp_settings.json   : file gộp { mcpServers: { [slug]: serverConfig } }
 *
 * Commands (từ webview qua postMessage):
 * - listInstalledMcp : đọc mọi MCP đã cài
 * - installMcp       : ghi 1 MCP vào servers/ rồi đồng bộ mcp_settings.json
 * - uninstallMcp     : xóa MCP khỏi servers/ rồi đồng bộ mcp_settings.json
 * ------------------------------------------------------------------
 */

import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { PathService } from "../../infrastructure/filesystem/path.service";

export class McpInstallHandler {
  private readonly pathService = PathService.getInstance();

  private getMcpDir(): string {
    return path.join(this.pathService.getContextRoot(), "mcp");
  }

  private getServersDir(): string {
    return path.join(this.getMcpDir(), "servers");
  }

  private ensureServersDir(): void {
    fs.mkdirSync(this.getServersDir(), { recursive: true });
  }

  private toSafeName(slug: string): string {
    const safe = slug.replace(/[^a-zA-Z0-9._-]/g, "_");
    return /^\.+$/.test(safe) ? "_" : safe;
  }

  private getServerFile(slug: string): string {
    return path.join(this.getServersDir(), `${this.toSafeName(slug)}.json`);
  }

  private readInstalled(): any[] {
    this.ensureServersDir();
    const dir = this.getServersDir();
    const records: any[] = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isFile() || !e.name.endsWith(".json")) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(dir, e.name), "utf8"));
        if (parsed && typeof parsed === "object") records.push(parsed);
      } catch (err: any) {
        console.error(`[McpInstallHandler] failed to read ${e.name}:`, err.message);
      }
    }
    return records;
  }

  private syncSettings(): void {
    const mcpServers: Record<string, unknown> = {};
    for (const r of this.readInstalled()) {
      if (r.slug && r.serverConfig) mcpServers[r.slug] = r.serverConfig;
    }
    fs.writeFileSync(
      path.join(this.getMcpDir(), "mcp_settings.json"),
      JSON.stringify({ mcpServers }, null, 2),
      "utf8",
    );
  }

  public async handleMcpInstall(
    message: any,
    webviewView: vscode.WebviewView,
  ) {
    const { requestId, command } = message;

    try {
      let data: any;

      switch (command) {
        case "listInstalledMcp": {
          data = this.readInstalled();
          break;
        }

        case "installMcp": {
          const mcp = message.mcp;
          if (!mcp?.slug) {
            throw new Error("installMcp requires an mcp with slug");
          }
          if (!mcp.serverConfig || typeof mcp.serverConfig !== "object") {
            throw new Error("installMcp requires a serverConfig object");
          }
          this.ensureServersDir();
          fs.writeFileSync(
            this.getServerFile(mcp.slug),
            JSON.stringify(mcp, null, 2),
            "utf8",
          );
          this.syncSettings();
          data = { slug: mcp.slug, installed: true };
          break;
        }

        case "uninstallMcp": {
          const slug = message.slug;
          if (!slug) {
            throw new Error("uninstallMcp requires a slug");
          }
          this.ensureServersDir();
          fs.rmSync(this.getServerFile(slug), { force: true });
          this.syncSettings();
          data = { slug, installed: false };
          break;
        }

        default:
          throw new Error(`Unknown MCP install command: ${command}`);
      }

      webviewView.webview.postMessage({
        command: `${command}Response`,
        requestId,
        data,
      });
    } catch (err: any) {
      console.error("[McpInstallHandler] error:", err.message);
      webviewView.webview.postMessage({
        command: `${command}Response`,
        requestId,
        error: err.message || "MCP install operation failed",
      });
    }
  }
}