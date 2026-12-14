import React from "react";
import { Loader2 } from "lucide-react";

interface ImportLoadingToastProps {
  message: string;
}

const ImportLoadingToast: React.FC<ImportLoadingToastProps> = ({ message }) => (
  <div
    style={{
      position: "absolute",
      bottom: "20px",
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: 300,
      backgroundColor: "var(--tertiary-bg)",
      border: "1px solid var(--border-color)",
      borderRadius: "10px",
      padding: "10px 16px",
      display: "flex",
      alignItems: "center",
      gap: "10px",
      boxShadow: "0 4px 24px rgba(0,0,0,0.3)",
      whiteSpace: "nowrap",
      animation: "importToastIn 0.2s ease",
    }}
  >
    <Loader2
      size={14}
      style={{
        animation: "importSpin 1s linear infinite",
        color: "var(--vscode-button-background, #3b82f6)",
        flexShrink: 0,
      }}
    />
    <span style={{ fontSize: "12px", fontWeight: 500, color: "var(--primary-text)" }}>
      {message}
    </span>
  </div>
);

export default ImportLoadingToast;