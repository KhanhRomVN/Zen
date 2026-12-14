import React from "react";
import { Plus, Search, Upload, Download, RefreshCw } from "lucide-react";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "@/shared/components/ui/Dropdown";
import ProviderFilterDropdown from "./ProviderFilterDropdown";

type ProviderFilterProps = React.ComponentProps<typeof ProviderFilterDropdown>;

interface AccountToolbarProps extends ProviderFilterProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  refreshingAll: boolean;
  onRefreshAll: () => void;
  onAdd: () => void;
  onImport: () => void;
  onExport: () => void;
}

const AccountToolbar: React.FC<AccountToolbarProps> = ({
  searchQuery,
  setSearchQuery,
  providerFilter,
  setProviderFilter,
  sortedProviderConfigs,
  providerScopedAccounts,
  refreshingAll,
  onRefreshAll,
  onAdd,
  onImport,
  onExport,
}) => (
  <div
    style={{
      padding: "8px 16px 12px",
      backgroundColor: "var(--tertiary-bg)",
      flexShrink: 0,
    }}
  >
    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
      <div style={{ position: "relative", flex: 1 }}>
        <input
          type="text"
          placeholder="Search by email, provider ID or provider name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="account-search-input"
          style={{
            width: "100%",
            padding: "8px 12px 8px 32px",
            fontSize: "13px",
            backgroundColor: "var(--input-bg)",
            border: "none",
            borderRadius: "8px",
            color: "var(--primary-text)",
            outline: "none",
            boxSizing: "border-box",
            height: "34px",
          }}
        />
        <Search
          style={{
            width: "14px",
            height: "14px",
            position: "absolute",
            left: "10px",
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--secondary-text)",
          }}
        />
      </div>

      <ProviderFilterDropdown
        providerFilter={providerFilter}
        setProviderFilter={setProviderFilter}
        sortedProviderConfigs={sortedProviderConfigs}
        providerScopedAccounts={providerScopedAccounts}
      />

      <button
        onClick={onRefreshAll}
        disabled={refreshingAll}
        style={{
          width: "34px",
          height: "34px",
          borderRadius: "8px",
          backgroundColor: "var(--input-bg)",
          border: "none",
          color: "var(--secondary-text)",
          cursor: refreshingAll ? "not-allowed" : "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          padding: 0,
          opacity: refreshingAll ? 0.6 : 1,
        }}
        title="Refresh accounts"
      >
        <RefreshCw
          size={16}
          style={refreshingAll ? { animation: "importSpin 1s linear infinite" } : undefined}
        />
      </button>

      <button
        onClick={onAdd}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor =
            "color-mix(in srgb, var(--vscode-button-background) 28%, transparent)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor =
            "color-mix(in srgb, var(--vscode-button-background) 15%, transparent)";
        }}
        style={{
          width: "34px",
          height: "34px",
          borderRadius: "8px",
          backgroundColor:
            "color-mix(in srgb, var(--vscode-button-background) 15%, transparent)",
          border: "1px dashed var(--vscode-button-background)",
          color: "var(--vscode-button-background)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
        title="Add account"
      >
        <Plus size={16} />
      </button>

      <Dropdown align="end" sideOffset={4}>
        <DropdownTrigger asChild>
          <button
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              backgroundColor: "var(--input-bg)",
              border: "none",
              color: "var(--secondary-text)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
            title="More options"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="1" />
              <circle cx="12" cy="5" r="1" />
              <circle cx="12" cy="19" r="1" />
            </svg>
          </button>
        </DropdownTrigger>
        <DropdownContent>
          <DropdownItem icon={<Upload size={14} />} onClick={onImport}>
            Import Account
          </DropdownItem>
          <DropdownItem icon={<Download size={14} />} onClick={onExport}>
            Export JSON
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
    </div>
  </div>
);

export default AccountToolbar;