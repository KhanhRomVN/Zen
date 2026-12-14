const connectionTypes = new Map<string, string>();

export const ProviderConnectionStore = {
  sync(providers: any[] | null | undefined): void {
    if (!Array.isArray(providers)) return;
    for (const p of providers) {
      const id = typeof p?.provider_id === "string" ? p.provider_id.toLowerCase() : "";
      if (id && typeof p?.connection_type === "string") connectionTypes.set(id, p.connection_type);
    }
  },
  get(providerId?: string | null): string | undefined {
    return providerId ? connectionTypes.get(providerId.toLowerCase()) : undefined;
  },
};