/**
 * ------------------------------------------------------------------
 * Sensitive File Store
 * ------------------------------------------------------------------
 * Zustand store quản lý các yêu cầu thao tác file nhạy cảm đang chờ
 * người dùng cho phép, kèm các quyền đã cấp trong session theo cặp
 * operation + đường dẫn. Store chỉ trả quyết định, executor tự thực thi.
 *
 * Main actions:
 * - ask() : Hỏi người dùng cho phép một operation, trả về Promise<boolean>
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Store ──
import { create } from "zustand";

// ─── Types ──────────────────────────────────────────────────────────────
export type SensitiveOperation = "read" | "write" | "replace" | "delete";

export const SENSITIVE_OPERATION_LABEL: Record<SensitiveOperation, string> = {
  read: "Read",
  write: "Write",
  replace: "Edit",
  delete: "Delete",
};

// ─── Interfaces ─────────────────────────────────────────────────────────
interface PendingSensitiveRequest {
  filePath: string;
  operation: SensitiveOperation;
  decide: (allow: boolean, forSession?: boolean) => void;
}

interface SensitiveFileStore {
  pending: Record<string, PendingSensitiveRequest>;
  sessionAllowed: string[];
  ask: (
    actionId: string,
    filePath: string,
    operation: SensitiveOperation,
  ) => Promise<boolean>;
}

// ─── Helpers ────────────────────────────────────────────────────────────
// ASSUMED: chỉ chuẩn hóa dấu phân cách và "./"; không đổi hoa/thường vì phụ thuộc OS của host
const normalizePath = (filePath: string) =>
  filePath
    .replace(/\\/g, "/")
    .replace(/\/{2,}/g, "/")
    .replace(/^(\.\/)+/, "");

const grantKey = (operation: SensitiveOperation, filePath: string) =>
  `${operation}:${normalizePath(filePath)}`;

// ─── Store ──────────────────────────────────────────────────────────────
export const useSensitiveFileStore = create<SensitiveFileStore>((set, get) => ({
  pending: {},
  sessionAllowed: [],
  ask: (actionId, filePath, operation) =>
    new Promise<boolean>((resolve) => {
      const key = grantKey(operation, filePath);
      if (get().sessionAllowed.includes(key)) {
        resolve(true);
        return;
      }
      get().pending[actionId]?.decide(false);
      const decide = (allow: boolean, forSession = false) => {
        set((state) => {
          const next = { ...state.pending };
          delete next[actionId];
          return {
            pending: next,
            sessionAllowed:
              allow && forSession
                ? [...state.sessionAllowed, key]
                : state.sessionAllowed,
          };
        });
        resolve(allow);
      };
      set((state) => ({
        pending: {
          ...state.pending,
          [actionId]: { filePath, operation, decide },
        },
      }));
    }),
}));