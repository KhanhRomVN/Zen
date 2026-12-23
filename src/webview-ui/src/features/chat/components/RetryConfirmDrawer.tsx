import React from "react";
import { RotateCw } from "lucide-react";
import { Drawer } from "@/shared/components/ui/Drawer/Drawer";

interface RetryConfirmDrawerProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const STYLES = `
.rcd-btn{flex:1;padding:9px 16px;border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600;transition:background-color .15s ease,color .15s ease}
.rcd-cancel{color:var(--secondary-text);background:color-mix(in srgb,var(--secondary-text) 12%,transparent)}
.rcd-cancel:hover{color:var(--primary-text);background:color-mix(in srgb,var(--secondary-text) 22%,transparent)}
.rcd-retry{color:var(--vscode-button-background);background:color-mix(in srgb,var(--vscode-button-background) 16%,transparent)}
.rcd-retry:hover{background:color-mix(in srgb,var(--vscode-button-background) 28%,transparent)}
`;

const RetryConfirmDrawer: React.FC<RetryConfirmDrawerProps> = ({ open, onCancel, onConfirm }) => (
  <Drawer portal open={open} onClose={onCancel} height="auto">
    <style>{STYLES}</style>
    <div
      style={{
        height: "2px",
        background: "color-mix(in srgb, var(--vscode-button-background) 70%, transparent)",
      }}
    />
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "6px",
        textAlign: "center",
        padding: "20px 20px 16px",
      }}
    >
      <div
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "10px",
          marginBottom: "6px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--vscode-button-background)",
          backgroundColor: "color-mix(in srgb, var(--vscode-button-background) 14%, transparent)",
        }}
      >
        <RotateCw size={18} />
      </div>
      <div style={{ fontSize: "15px", fontWeight: 600, color: "var(--primary-text)" }}>
        Retry request?
      </div>
      <div
        style={{
          maxWidth: "340px",
          fontSize: "12px",
          lineHeight: 1.5,
          color: "var(--secondary-text)",
        }}
      >
        This response and every message after it will be removed, then the request is sent again.
      </div>
    </div>
    <div style={{ display: "flex", gap: "8px", padding: "0 20px 20px" }}>
      <button className="rcd-btn rcd-cancel" onClick={onCancel}>
        Cancel
      </button>
      <button className="rcd-btn rcd-retry" onClick={onConfirm}>
        Retry
      </button>
    </div>
  </Drawer>
);

export default RetryConfirmDrawer;