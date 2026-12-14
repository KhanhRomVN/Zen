import React from "react";
import { Drawer } from "@/shared/components/ui/Drawer/Drawer";

interface RetryConfirmDrawerProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const buttonStyle: React.CSSProperties = {
  padding: "8px 16px",
  borderRadius: "6px",
  border: "1px solid var(--border-color)",
  cursor: "pointer",
  fontSize: "13px",
  fontWeight: 600,
};

const RetryConfirmDrawer: React.FC<RetryConfirmDrawerProps> = ({ open, onCancel, onConfirm }) => (
  <Drawer
    portal
    open={open}
    onClose={onCancel}
    title="Retry request?"
    description="This response and every message after it will be removed, then the request is sent again."
    height="auto"
  >
    <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", padding: "12px 16px" }}>
      <button
        onClick={onCancel}
        style={{ ...buttonStyle, background: "transparent", color: "var(--secondary-text)" }}
      >
        Cancel
      </button>
      <button
        onClick={onConfirm}
        style={{
          ...buttonStyle,
          background: "var(--vscode-button-background)",
          color: "var(--vscode-button-foreground)",
        }}
      >
        Retry
      </button>
    </div>
  </Drawer>
);

export default RetryConfirmDrawer;