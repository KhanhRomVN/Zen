import type {
  McpListResponse,
  McpServerDetail,
} from "../types/mcp.types";
import {
  messageDispatcher,
  extensionService,
} from "@/shared/platform/extension.service";

const REQUEST_TIMEOUT_MS = 15000;

function fetchViaExtension(payload: {
  apiType: "mcp-list" | "mcp-detail";
  query?: string;
  slug?: string;
  limit?: number;
  offset?: number;
}): Promise<any> {
  return new Promise((resolve, reject) => {
    const requestId = `fetchSkillAPI-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    messageDispatcher.register(
      requestId,
      (message: any) => {
        if (message.error) reject(new Error(message.error));
        else resolve(message.data);
      },
      REQUEST_TIMEOUT_MS,
      () =>
        reject(
          new Error(`fetchSkillAPI timeout after ${REQUEST_TIMEOUT_MS}ms`),
        ),
    );

    extensionService.postMessage({
      command: "fetchSkillAPI",
      requestId,
      ...payload,
    });
  });
}

export function fetchMcpList(
  query: string,
  limit: number = 24,
  offset: number = 0,
): Promise<McpListResponse> {
  return fetchViaExtension({ apiType: "mcp-list", query, limit, offset });
}

export function fetchMcpDetail(slug: string): Promise<McpServerDetail> {
  return fetchViaExtension({ apiType: "mcp-detail", slug });
}