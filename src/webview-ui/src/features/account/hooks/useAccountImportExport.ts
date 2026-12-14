import { useState } from "react";
import { useSettings } from "@/context/SettingsContext";
import {
  extensionService,
  messageDispatcher,
} from "@/shared/platform/extension.service";
import type { DuplicateEntry } from "../components/account_import/ImportDuplicatesDrawer";
import type { FlatAccount } from "../types/account.types";
import type { useAccounts } from "./useAccounts";

type AccountsState = ReturnType<typeof useAccounts>;

interface UseAccountImportExportOptions {
  accounts: FlatAccount[];
  pagination: AccountsState["pagination"];
  fetchAccounts: AccountsState["fetchAccounts"];
}

export const useAccountImportExport = ({
  accounts,
  pagination,
  fetchAccounts,
}: UseAccountImportExportOptions) => {
  const { apiUrl } = useSettings();
  const [importDuplicates, setImportDuplicates] = useState<DuplicateEntry[]>([]);
  const [importLoading, setImportLoading] = useState(false);
  const [importLoadingMsg, setImportLoadingMsg] = useState("");
  const [importDuplicatesOpen, setImportDuplicatesOpen] = useState(false);

  const handleImport = () => {
    const requestId = `import-${Date.now()}`;

    messageDispatcher.register(
      requestId,
      (msg) => {
        if (msg.status === "analyzing") {
          setImportLoading(true);
          setImportLoadingMsg(`Analyzing ${msg.count} account${msg.count !== 1 ? "s" : ""}\u2026`);
          return true;
        }

        setImportLoading(false);
        setImportLoadingMsg("");

        if (msg.error) {
          console.error("[Import] Error:", msg.error);
          return;
        }

        if (msg.isSqlite) {
          fetchAccounts(pagination.page, pagination.limit, true);
          return;
        }

        const previewAccounts = msg.preview?.data?.accounts;
        if (!Array.isArray(previewAccounts) || previewAccounts.length === 0) {
          console.warn("[Import] Preview returned empty accounts");
          return;
        }

        setImportDuplicates(previewAccounts);
        setImportDuplicatesOpen(true);
      },
      60_000,
      () => {
        setImportLoading(false);
        setImportLoadingMsg("");
        console.warn("[Import] Timeout after 60s");
      },
    );

    extensionService.postMessage({
      command: "importAccounts",
      apiUrl,
      requestId,
    });
  };

  const handleConfirmImport = async (selectedEntries: DuplicateEntry[]) => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };

    const toInsert = selectedEntries
      .filter((e: any) => e.kind === "new")
      .map((e: any) => e.incoming);

    const toOverride = selectedEntries.filter((e: any) => e.kind === "changed");

    await Promise.all([
      toInsert.length > 0
        ? fetch(`${apiUrl}/v1/accounts/import`, {
            method: "POST",
            headers,
            body: JSON.stringify(toInsert),
          })
        : Promise.resolve(),

      ...toOverride.map((entry: any) =>
        fetch(`${apiUrl}/v1/accounts/override`, {
          method: "POST",
          headers,
          body: JSON.stringify({ existingId: entry.existing.id, incoming: entry.incoming }),
        }),
      ),
    ]);

    fetchAccounts(pagination.page, pagination.limit, true);
  };

  const handleExport = () => {
    const fileName = `zen-${accounts.length}-${Date.now()}.json`;
    extensionService.postMessage({
      command: "exportAccounts",
      fileName,
      content: JSON.stringify(accounts, null, 2),
    });
  };

  const handleExportSelected = (selected: FlatAccount[]) => {
    const fileName = `zen-selected-${selected.length}-${Date.now()}.json`;
    extensionService.postMessage({
      command: "exportAccounts",
      fileName,
      content: JSON.stringify(selected, null, 2),
    });
  };

  return {
    importDuplicates,
    importLoading,
    importLoadingMsg,
    importDuplicatesOpen,
    setImportDuplicatesOpen,
    handleImport,
    handleConfirmImport,
    handleExport,
    handleExportSelected,
  };
};