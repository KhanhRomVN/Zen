/**
 * ------------------------------------------------------------------
 * useApiConfiguration
 * ------------------------------------------------------------------
 * Quản lý cấu hình API của chat: URL backend và danh sách provider.
 *
 * Main features:
 * - Đọc backend-api-url từ storage và chuẩn hoá dấu "/" cuối
 * - Tải danh sách provider từ /v1/providers và đồng bộ connection type
 * - Trả về apiUrl, isApiUrlReady, providers cùng các setter
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React from "react";
import { useState, useEffect } from "react";

// ── Services ──
import { extensionService } from "@/shared/platform/extension.service";

// ── Stores ──
import { ProviderConnectionTypeStore } from "../../stores/provider_connection_type.store";

// ─── Hook ───────────────────────────────────────────────────────────────
export const useApiConfiguration = () => {
  // ── State ──
  const [apiUrl, setApiUrl] = useState("http://localhost:8888");

  React.useEffect(() => {
    const onUrl = (e: Event) =>
      setApiUrl((url) => (/\/\/(localhost|127\.0\.0\.1)[:\/]/.test(url) ? (e as CustomEvent<string>).detail : url));
    window.addEventListener("aiweb2api-url", onUrl);
    return () => window.removeEventListener("aiweb2api-url", onUrl);
  }, []);
  const [isApiUrlReady, setIsApiUrlReady] = useState(false);
  const [providers, setProviders] = useState<any[]>([]);

  // ── Effects ──
  // Load API URL from storage
  useEffect(() => {
    const storage = extensionService.getStorage();
    storage
      .get("backend-api-url")
      .then((res: any) => {
        if (res?.value?.startsWith("http")) {
          const url = res.value.endsWith("/")
            ? res.value.slice(0, -1)
            : res.value;
          setApiUrl(url);
        }
        setIsApiUrlReady(true);
      })
      .catch((err: any) => {
        console.warn(
          "[Zen] ChatPanel failed to load apiUrl from storage:",
          err,
        );
        setIsApiUrlReady(true);
      });
  }, []);

  // Fetch providers from API
  useEffect(() => {
    if (!apiUrl) return;
    fetch(`${apiUrl}/v1/providers`)
      .then((r) => r.json())
      .then((res: any) => {
        const data = Array.isArray(res) ? res : res?.data;
        if (Array.isArray(data)) {
          ProviderConnectionTypeStore.sync(data);
          setProviders(data);
        }
      })
      .catch(() => {});
  }, [apiUrl]);

  return {
    apiUrl,
    setApiUrl,
    isApiUrlReady,
    providers,
    setProviders,
  };
};
