/**
 * ------------------------------------------------------------------
 * Provider Connection Type Store
 * ------------------------------------------------------------------
 * Lưu trong bộ nhớ loại kết nối (connection_type) của từng provider,
 * tra cứu theo providerId không phân biệt hoa thường.
 *
 * Main functions:
 * - sync() : Thay thế toàn bộ snapshot connection_type bằng danh sách provider mới
 * - get()  : Lấy connection_type của một provider
 * - getWebsite() : Lấy website của một provider
 * ------------------------------------------------------------------
 */

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ProviderConnectionInfo {
  provider_id?: unknown;
  connection_type?: unknown;
  website?: unknown;
}

// ─── Constants ──────────────────────────────────────────────────────────
let connectionTypes = new Map<string, string>();
let websites = new Map<string, string>();

// ─── Store ──────────────────────────────────────────────────────────────
export const ProviderConnectionTypeStore = {
  // ASSUMED: /v1/providers trả full list nên sync thay thế toàn bộ snapshot, provider cũ bị loại bỏ
  sync(providers: ProviderConnectionInfo[] | null | undefined): void {
    if (!Array.isArray(providers)) return;
    const next = new Map<string, string>();
    const nextWebsites = new Map<string, string>();
    for (const p of providers) {
      const id = typeof p?.provider_id === "string" ? p.provider_id.toLowerCase() : "";
      if (id && typeof p?.connection_type === "string") next.set(id, p.connection_type);
      if (id && typeof p?.website === "string") nextWebsites.set(id, p.website);
    }
    connectionTypes = next;
    websites = nextWebsites;
  },
  getWebsite(providerId?: string | null): string | undefined {
    return providerId ? websites.get(providerId.toLowerCase()) : undefined;
  },
  get(providerId?: string | null): string | undefined {
    return providerId ? connectionTypes.get(providerId.toLowerCase()) : undefined;
  },
};