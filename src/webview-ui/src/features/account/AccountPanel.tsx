/**
 * ------------------------------------------------------------------
 * AccountPanel
 * ------------------------------------------------------------------
 * Panel quản lý tài khoản — hiển thị danh sách tài khoản, tìm kiếm,
 * lọc theo provider, thêm/xóa/chuyển đổi tài khoản CLI.

 * Main features:
 * - Hiển thị danh sách tài khoản kèm thống kê daily requests/tokens
 * - Tìm kiếm theo email và lọc theo provider
 * - Thêm tài khoản mới (drawer), import JSON, xóa đơn lẻ hoặc hàng loạt
 * - Chuyển đổi tài khoản đang hoạt động trên CLI
 * ------------------------------------------------------------------
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { PANEL_ENTER, listItem } from "@/shared/motion/motion.presets";

import AccountCard from "./components/account_list/AccountCard";
import AccountPanelHeader from "./components/account_list/AccountPanelHeader";
import AccountPanelStyles from "./components/shared/AccountPanelStyles";
import AccountToolbar from "./components/account_list/AccountToolbar";
import AccountListEmptyState from "./components/account_list/AccountListEmptyState";
import AddAccountDrawer from "./components/account_creation/AddAccountDrawer";
import EditAccountDrawer from "./components/account_management/EditAccountDrawer";
import ConfirmDeleteAccountDrawer from "./components/account_management/ConfirmDeleteAccountDrawer";
import ImportDuplicatesDrawer from "./components/account_import/ImportDuplicatesDrawer";
import ImportLoadingToast from "./components/account_import/ImportLoadingToast";
import SelectionOverlayBar from "./components/account_list/SelectionOverlayBar";
import { AccountListSkeleton } from "./components/account_list/AccountListSkeleton";

import { useAccounts } from "./hooks/useAccounts";
import { useAccountImportExport } from "./hooks/useAccountImportExport";
import { useRefreshAllAccounts } from "./hooks/useRefreshAllAccounts";

import { FlatAccount } from "./types/account.types";

interface AccountPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const AccountPanel: React.FC<AccountPanelProps> = ({ isOpen, onClose }) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editAccount, setEditAccount] = useState<FlatAccount | null>(null);
  const [reauthAccount, setReauthAccount] = useState<FlatAccount | null>(null);

  const {
    accounts,
    providerScopedAccounts,
    loading,
    providerConfigs,
    searchQuery,
    setSearchQuery,
    pagination,
    selectedAccounts,
    confirmOpen,
    setConfirmOpen,
    deleteItem,
    deleteLoading,
    executeDelete,
    fetchAccounts,
    handleDelete,
    handleBulkDelete,
    toggleSelection,
    toggleAll,
    providerFilter,
    setProviderFilter,
    statsPeriod,
    switchKiroAccount,
    refreshAccountToken,
    statusFilter,
  } = useAccounts(isOpen);

  const importExport = useAccountImportExport({
    accounts,
    pagination,
    fetchAccounts,
  });

  const refreshAll = useRefreshAllAccounts({
    accounts,
    providerConfigs,
    pagination,
    fetchAccounts,
    refreshAccountToken,
  });

  const allVisibleSelected =
    accounts.length > 0 &&
    accounts.every((acc) => selectedAccounts.has(acc.id));

  const sortedProviderConfigs = [...providerConfigs].sort((a, b) => {
    if (a.is_enabled === b.is_enabled) return 0;
    return a.is_enabled ? -1 : 1;
  });

  const handleSelectAll = () => {
    if (allVisibleSelected) {
      const newSelected = new Set(selectedAccounts);
      accounts.forEach((acc) => newSelected.delete(acc.id));
      toggleAll(newSelected);
    } else {
      const newSelected = new Set(selectedAccounts);
      accounts.forEach((acc) => newSelected.add(acc.id));
      toggleAll(newSelected);
    }
  };

  const refreshAccounts = () =>
    fetchAccounts(pagination.page, pagination.limit, true);

  const getProviderName = (providerId: string) =>
    providerConfigs.find((p) => p.provider_id === providerId)?.provider_name ||
    providerId;

  const sortedAccounts = [...accounts].sort(
    (a, b) =>
      getProviderName(a.provider_id).localeCompare(
        getProviderName(b.provider_id),
      ) || a.provider_id.localeCompare(b.provider_id),
  );

  if (!isOpen) return null;

  return (
    <motion.div
      {...PANEL_ENTER}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        backgroundColor: "var(--secondary-bg)",
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <AccountPanelHeader onClose={onClose} />

      <AccountToolbar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        providerFilter={providerFilter}
        setProviderFilter={setProviderFilter}
        sortedProviderConfigs={sortedProviderConfigs}
        providerScopedAccounts={providerScopedAccounts}
        refreshingAll={refreshAll.refreshingAll}
        onRefreshAll={refreshAll.handleRefreshAll}
        onAdd={() => setDialogOpen(true)}
        onImport={importExport.handleImport}
        onExport={importExport.handleExport}
      />

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "12px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        {loading && accounts.length === 0 ? (
          <AccountListSkeleton count={5} />
        ) : accounts.length === 0 ? (
          <AccountListEmptyState filtered={!!(searchQuery || statusFilter)} />
        ) : (
          sortedAccounts.map((account, index) => (
            <motion.div key={account.id} {...listItem(index)}>
            {sortedAccounts[index - 1]?.provider_id !== account.provider_id && (
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--secondary-text)",
                  padding: "4px 12px 6px",
                }}
              >
                {getProviderName(account.provider_id)}
              </div>
            )}
            <AccountCard
              account={account}
              isSelected={selectedAccounts.has(account.id)}
              anySelected={selectedAccounts.size > 0}
              onToggleSelect={() => toggleSelection(account.id)}
              onDelete={() => {
                const pc = providerConfigs.find((p) => p.provider_id === account.provider_id);
                handleDelete(account.id, account.email, pc?.provider_name, pc?.website);
              }}
              onSwitch={() => switchKiroAccount(account.id)}
              onRefreshToken={() => refreshAccountToken(account.id, account.provider_id)}
              onEdit={() => setEditAccount(account)}
              onSignIn={() => {
                setReauthAccount(account);
                setDialogOpen(true);
              }}
              providerConfig={providerConfigs.find(
                (p) => p.provider_id === account.provider_id,
              )}
              statsPeriod={statsPeriod}
              externalRefreshing={refreshAll.refreshingIds.has(account.id)}
              externalRefreshResult={refreshAll.refreshResults[account.id] ?? null}
            />
            </motion.div>
          ))
        )}
      </div>

      <AddAccountDrawer
        open={dialogOpen}
        onOpenChange={(o) => {
          setDialogOpen(o);
          if (!o) setReauthAccount(null);
        }}
        reauthAccount={reauthAccount}
        onSuccess={refreshAccounts}
      />

      <EditAccountDrawer
        open={!!editAccount}
        account={editAccount}
        onOpenChange={(o) => { if (!o) setEditAccount(null); }}
        onSuccess={refreshAccounts}
        providerConfig={
          editAccount
            ? providerConfigs.find((p) => p.provider_id === editAccount.provider_id) ?? null
            : null
        }
      />

      <ConfirmDeleteAccountDrawer
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={executeDelete}
        loading={deleteLoading}
        email={deleteItem?.email}
        providerName={deleteItem?.provider_name}
        websiteUrl={deleteItem?.website_url}
        count={deleteItem ? 1 : selectedAccounts.size}
      />

      <ImportDuplicatesDrawer
        open={importExport.importDuplicatesOpen}
        onOpenChange={importExport.setImportDuplicatesOpen}
        duplicates={importExport.importDuplicates}
        providerConfigs={providerConfigs}
        onOverride={importExport.handleConfirmImport}
        onDone={refreshAccounts}
      />

      {importExport.importLoading && (
        <ImportLoadingToast message={importExport.importLoadingMsg} />
      )}

      {selectedAccounts.size > 0 && (
        <SelectionOverlayBar
          selectedCount={selectedAccounts.size}
          allVisibleSelected={allVisibleSelected}
          onSelectAll={handleSelectAll}
          onCopySelected={() => {
            const selected = accounts.filter((a) => selectedAccounts.has(a.id));
            navigator.clipboard.writeText(JSON.stringify(selected, null, 2));
          }}
          onRefreshSelected={() => {
            accounts
              .filter((a) => selectedAccounts.has(a.id))
              .forEach((a) => refreshAccountToken(a.id, a.provider_id));
          }}
          onExportSelected={() =>
            importExport.handleExportSelected(
              accounts.filter((a) => selectedAccounts.has(a.id)),
            )
          }
          onDeleteSelected={handleBulkDelete}
        />
      )}

      <AccountPanelStyles />
    </motion.div>
  );
};

export default AccountPanel;