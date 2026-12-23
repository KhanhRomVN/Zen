import React from "react";
import { Drawer } from "@/shared/components/ui/Drawer/Drawer";

interface DeleteAgentConfirmDrawerProps {
  open: boolean;
  icon: React.ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "primary" | "danger";
  onCancel: () => void;
  onConfirm: () => void;
}

const STYLES = `
.cd-btn{flex:1;padding:9px 16px;border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600;transition:background-color .15s ease,color .15s ease}
.cd-cancel{color:var(--secondary-text);background:color-mix(in srgb,var(--secondary-text) 12%,transparent)}
.cd-cancel:hover{color:var(--primary-text);background:color-mix(in srgb,var(--secondary-text) 22%,transparent)}
.cd-confirm{color:var(--cd-color);background:color-mix(in srgb,var(--cd-color) 16%,transparent)}
.cd-confirm:hover{background:color-mix(in srgb,var(--cd-color) 28%,transparent)}
`;

const TONE_COLOR = {
  primary: "var(--vscode-button-background)",
  danger: "var(--vscode-errorForeground, #f44336)",
} as const;

const DeleteAgentConfirmDrawer: React.FC<DeleteAgentConfirmDrawerProps> = ({
  open,
  icon,
  title,
  description,
  confirmLabel,
  tone = "primary",
  onCancel,
  onConfirm,
}) => {
  const color = TONE_COLOR[tone];
  return (
    <Drawer portal open={open} onClose={onCancel} height="auto">
      <style>{STYLES}</style>
      <div
        style={
          {
            "--cd-color": color,
            display: "flex",
            flexDirection: "column",
          } as React.CSSProperties
        }
      >
        <div style={{ height: "2px", background: "color-mix(in srgb, var(--cd-color) 70%, transparent)" }} />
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
              color: "var(--cd-color)",
              backgroundColor: "color-mix(in srgb, var(--cd-color) 14%, transparent)",
            }}
          >
            {icon}
          </div>
          <div style={{ fontSize: "15px", fontWeight: 600, color: "var(--primary-text)" }}>{title}</div>
          <div
            style={{
              maxWidth: "340px",
              fontSize: "12px",
              lineHeight: 1.5,
              color: "var(--secondary-text)",
            }}
          >
            {description}
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", padding: "0 20px 20px" }}>
          <button className="cd-btn cd-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button className="cd-btn cd-confirm" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Drawer>
  );
};

export default DeleteAgentConfirmDrawer;