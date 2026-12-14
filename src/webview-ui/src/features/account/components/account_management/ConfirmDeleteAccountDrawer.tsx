/**
 * ------------------------------------------------------------------
 * ConfirmDeleteAccountDrawer
 * ------------------------------------------------------------------
 * Bottom-sheet drawer xác nhận xóa tài khoản.
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
import React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Drawer } from "@/shared/components/ui/Drawer";
import { getFaviconUrl } from "@/shared/utils/favicon.util";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface ConfirmDeleteAccountDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  loading: boolean;
  email?: string;
  providerName?: string;
  websiteUrl?: string;
  count: number;
}

// ─── Component ──────────────────────────────────────────────────────────
const ConfirmDeleteAccountDrawer: React.FC<ConfirmDeleteAccountDrawerProps> = ({
  open,
  onOpenChange,
  onConfirm,
  loading,
  email,
  providerName,
  websiteUrl,
  count,
}) => {
  const faviconUrl = websiteUrl ? getFaviconUrl(websiteUrl) : null;
  const isBulk = count > 1;

  return (
    <>
      <Drawer
        open={open}
        onClose={() => onOpenChange(false)}
        height="auto"
        showHandle
        closeOnBackdrop={!loading}
      >
        {/* Content */}
        <div style={{ padding: "12px 16px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>

          {/* Badge icon */}
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "10px",
              backgroundColor: "rgba(239,68,68,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Trash2 size={20} color="var(--vscode-errorForeground, #ef4444)" />
          </div>

          {/* Title */}
          <div
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "var(--primary-text)",
              textAlign: "center",
            }}
          >
            Delete Account?
          </div>

          {/* Account info */}
          <div
            style={{
              fontSize: "12px",
              color: "var(--secondary-text)",
              opacity: 0.8,
              textAlign: "center",
              lineHeight: 1.5,
            }}
          >
            {isBulk ? (
              <span>Do you want to permanently delete {count} selected accounts? This action cannot be undone.</span>
            ) : (
              <span>
                Do you want to permanently delete
                {(providerName || email) && (
                  <>
                    {" "}the account
                    {faviconUrl && (
                      <img
                        src={faviconUrl}
                        alt=""
                        width={12}
                        height={12}
                        style={{ borderRadius: "2px", flexShrink: 0, verticalAlign: "middle", margin: "0 3px" }}
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                      />
                    )}
                    {providerName && <strong style={{ color: "var(--primary-text)", fontWeight: 600 }}>{providerName}</strong>}
                    {providerName && email && " · "}
                    {email && <strong style={{ color: "var(--primary-text)", fontWeight: 600 }}>{email}</strong>}
                  </>
                )}
                ? This action cannot be undone.
              </span>
            )}
          </div>

          {/* Buttons */}
          <div style={{ display: "flex", gap: "8px", width: "100%", marginTop: "4px" }}>
            <button
              onClick={() => onOpenChange(false)}
              disabled={loading}
              style={{
                flex: 1,
                padding: "9px",
                borderRadius: "9px",
                backgroundColor: "rgba(128,128,128,0.08)",
                border: "none",
                color: "var(--secondary-text)",
                fontSize: "12px",
                fontWeight: 500,
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.5 : 1,
                whiteSpace: "nowrap",
              }}
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={loading}
              style={{
                flex: 1,
                padding: "9px",
                borderRadius: "9px",
                backgroundColor: "rgba(239,68,68,0.12)",
                border: "none",
                color: "var(--vscode-errorForeground, #ef4444)",
                fontSize: "12px",
                fontWeight: 600,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                opacity: loading ? 0.7 : 1,
                whiteSpace: "nowrap",
              }}
            >
              {loading && <Loader2 size={12} style={{ animation: "cdSpin 1s linear infinite" }} />}
              {loading ? "Deleting…" : "Delete"}
            </button>
          </div>
        </div>
      </Drawer>

      <style>{`
        @keyframes cdSlideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        @keyframes cdFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes cdSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
};

export default ConfirmDeleteAccountDrawer;
