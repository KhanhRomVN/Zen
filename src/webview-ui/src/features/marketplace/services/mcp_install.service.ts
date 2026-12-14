/**
 * ------------------------------------------------------------------
 * MCP Install Service
 * ------------------------------------------------------------------
 * Giao tiếp với extension host để quản lý MCP server đã cài.
 * Dữ liệu lưu trong `~/.khanhromvn-zen/mcp/` (servers/{slug}.json và
 * mcp_settings.json).
 * ------------------------------------------------------------------
 */

import type { InstalledMcp } from "../types/mcp.types";
import { extensionService } from "@/shared/platform/extension.service";

const REQUEST_TIMEOUT_MS = 10000;

export async function listInstalledMcp(): Promise<InstalledMcp[]> {
  const { data } = await extensionService.request(
    "listInstalledMcp",
    {},
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
  return Array.isArray(data) ? (data as InstalledMcp[]) : [];
}

export async function installMcp(mcp: InstalledMcp): Promise<void> {
  await extensionService.request(
    "installMcp",
    { mcp: { ...mcp } },
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
}

export async function uninstallMcp(slug: string): Promise<void> {
  await extensionService.request(
    "uninstallMcp",
    { slug },
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
}