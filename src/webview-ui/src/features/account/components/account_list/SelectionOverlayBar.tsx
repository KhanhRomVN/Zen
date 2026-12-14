import React, { useState } from "react";
import {
  Trash2,
  Copy,
  RefreshCw,
  Download,
  CheckSquare,
  Square,
} from "lucide-react";

interface OverlayBarProps {
  selectedCount: number;
  allVisibleSelected: boolean;
  onSelectAll: () => void;
  onCopySelected: () => void;
  onRefreshSelected: () => void;
  onExportSelected: () => void;
  onDeleteSelected: () => void;
}

const OverlayBarButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  variant?: "default" | "danger";
  title?: string;
}> = ({ icon, label, onClick, variant = "default", title }) => {
  const [hovered, setHovered] = useState(false);
  const isDanger = variant === "danger";
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={title ?? label}
      style={{
        display: "flex",
        alignItems: "center",
        gap: hovered ? "6px" : "0",
        padding: hovered ? "6px 10px" : "6px 8px",
        borderRadius: "8px",
        border: "none",
        backgroundColor: isDanger
          ? hovered ? "rgba(239,68,68,0.18)" : "rgba(239,68,68,0.08)"
          : hovered ? "rgba(255,255,255,0.1)" : "transparent",
        color: isDanger
          ? "var(--vscode-errorForeground, #f87171)"
          : "var(--primary-text)",
        cursor: "pointer",
        fontSize: "12px",
        fontWeight: 500,
        transition: "all 0.15s ease",
        whiteSpace: "nowrap",
        overflow: "hidden",
        maxWidth: hovered ? "140px" : "32px",
        flexShrink: 0,
      }}
    >
      <span style={{ flexShrink: 0, display: "flex", alignItems: "center" }}>{icon}</span>
      <span style={{
        overflow: "hidden",
        maxWidth: hovered ? "100px" : "0",
        opacity: hovered ? 1 : 0,
        transition: "max-width 0.15s ease, opacity 0.1s ease",
        whiteSpace: "nowrap",
      }}>
        {label}
      </span>
    </button>
  );
};

const SelectionOverlayBar: React.FC<OverlayBarProps> = ({
  selectedCount, allVisibleSelected,
  onSelectAll, onCopySelected, onRefreshSelected, onExportSelected, onDeleteSelected,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        bottom: "20px",
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(90%, calc(100% - 32px))",
        backgroundColor: "var(--vscode-editorWidget-background, #1e1e2e)",
        border: "1.5px dashed color-mix(in srgb, var(--vscode-focusBorder, #3b82f6) 50%, transparent)",
        borderRadius: "14px",
        padding: "6px 10px",
        display: "flex",
        alignItems: "center",
        gap: "4px",
        zIndex: 200,
        boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
        animation: "overlaySlideUp 0.2s ease",
        backdropFilter: "blur(8px)",
      }}
    >
      <div style={{
        fontSize: "11px",
        fontWeight: 600,
        color: "var(--vscode-focusBorder, #3b82f6)",
        backgroundColor: "color-mix(in srgb, var(--vscode-focusBorder, #3b82f6) 12%, transparent)",
        padding: "3px 8px",
        borderRadius: "6px",
        whiteSpace: "nowrap",
        flexShrink: 0,
        marginRight: "4px",
      }}>
        {selectedCount} selected
      </div>

      <div style={{ width: "1px", height: "20px", backgroundColor: "var(--border-color)", flexShrink: 0 }} />

      <OverlayBarButton
        icon={allVisibleSelected ? <CheckSquare size={14} /> : <Square size={14} />}
        label={allVisibleSelected ? "Deselect All" : "Select All"}
        onClick={onSelectAll}
        title={allVisibleSelected ? "Deselect all visible" : "Select all visible"}
      />

      <OverlayBarButton
        icon={<Copy size={14} />}
        label="Copy JSON"
        onClick={onCopySelected}
        title="Copy selected as JSON"
      />

      <OverlayBarButton
        icon={<RefreshCw size={14} />}
        label="Refresh Tokens"
        onClick={onRefreshSelected}
        title="Refresh tokens for selected"
      />

      <OverlayBarButton
        icon={<Download size={14} />}
        label="Export"
        onClick={onExportSelected}
        title="Export selected to JSON file"
      />

      <div style={{ flex: 1 }} />

      <div style={{ width: "1px", height: "20px", backgroundColor: "var(--border-color)", flexShrink: 0 }} />

      <OverlayBarButton
        icon={<Trash2 size={14} />}
        label="Delete"
        onClick={onDeleteSelected}
        variant="danger"
        title="Delete selected accounts"
      />
    </div>
  );
};

export default SelectionOverlayBar;