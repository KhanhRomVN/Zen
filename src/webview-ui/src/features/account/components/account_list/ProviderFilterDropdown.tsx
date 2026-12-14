import React from "react";
import { Filter } from "lucide-react";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "@/shared/components/ui/Dropdown";
import { getFaviconUrl } from "@/shared/utils/favicon.util";
import type { useAccounts } from "../../hooks/useAccounts";

type AccountsState = ReturnType<typeof useAccounts>;

const CountBadge: React.FC<{ count: number }> = ({ count }) => (
  <span
    style={{
      minWidth: "20px",
      height: "18px",
      padding: "0 6px",
      borderRadius: "5px",
      backgroundColor: "rgba(128,128,128,0.18)",
      color: "var(--secondary-text)",
      fontSize: "10px",
      fontWeight: 600,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      boxSizing: "border-box",
    }}
  >
    {count}
  </span>
);

interface ProviderFilterDropdownProps {
  providerFilter: string;
  setProviderFilter: (providerId: string) => void;
  sortedProviderConfigs: AccountsState["providerConfigs"];
  providerScopedAccounts: AccountsState["providerScopedAccounts"];
}

const ProviderFilterDropdown: React.FC<ProviderFilterDropdownProps> = ({
  providerFilter,
  setProviderFilter,
  sortedProviderConfigs,
  providerScopedAccounts,
}) => (
  <Dropdown align="end" sideOffset={4}>
    <DropdownTrigger asChild>
      <button
        style={{
          width: "34px",
          height: "34px",
          borderRadius: "8px",
          backgroundColor: providerFilter
            ? "color-mix(in srgb, var(--vscode-button-background) 15%, transparent)"
            : "var(--input-bg)",
          border: providerFilter
            ? "1px solid color-mix(in srgb, var(--vscode-button-background) 40%, transparent)"
            : "none",
          color: providerFilter
            ? "var(--vscode-button-background)"
            : "var(--secondary-text)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          transition: "all 0.15s ease",
          padding: 0,
        }}
        title={
          providerFilter
            ? `Filtering: ${sortedProviderConfigs.find((p) => p.provider_id === providerFilter)?.provider_name ?? providerFilter}`
            : "Filter by provider"
        }
      >
        {(() => {
          if (!providerFilter) return <Filter size={16} />;
          const pc = sortedProviderConfigs.find((p) => p.provider_id === providerFilter);
          if (!pc?.website) return <Filter size={16} />;
          return (
            <img
              src={getFaviconUrl(pc.website)}
              alt={pc.provider_name}
              style={{ width: "18px", height: "18px", objectFit: "contain", borderRadius: "3px" }}
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
                const parent = (e.target as HTMLImageElement).parentElement;
                if (parent) {
                  parent.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;
                }
              }}
            />
          );
        })()}
      </button>
    </DropdownTrigger>
    <DropdownContent hideScrollbar>
      <DropdownItem
        icon={
          <div
            style={{
              width: "16px",
              height: "16px",
              borderRadius: "3px",
              backgroundColor: "rgba(128,128,128,0.15)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "9px",
              fontWeight: "bold",
              color: "var(--secondary-text)",
            }}
          >
            All
          </div>
        }
        onClick={() => setProviderFilter("")}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          All Providers
          <CountBadge count={providerScopedAccounts.length} />
        </span>
      </DropdownItem>
      {sortedProviderConfigs.map((provider) => (
        <DropdownItem
          key={provider.provider_id}
          disabled={provider.is_enabled === false}
          icon={
            <img
              src={getFaviconUrl(provider.website)}
              alt={provider.provider_name}
              style={{
                width: "16px",
                height: "16px",
                objectFit: "contain",
              }}
              onError={(e) => {
                console.error(
                  `[Favicon] Load FAILED: ${provider.provider_id} -> ${getFaviconUrl(provider.website)}`,
                );
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          }
          onClick={() => setProviderFilter(provider.provider_id)}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {provider.provider_name}
            <CountBadge
              count={
                providerScopedAccounts.filter(
                  (acc) => acc.provider_id === provider.provider_id,
                ).length
              }
            />
          </span>
        </DropdownItem>
      ))}
    </DropdownContent>
  </Dropdown>
);

export default ProviderFilterDropdown;