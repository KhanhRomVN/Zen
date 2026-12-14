import React, { useState } from "react";


interface AccountPanelHeaderProps {
  onClose: () => void;
}

const AccountPanelHeader: React.FC<AccountPanelHeaderProps> = ({ onClose }) => {
  const [closeHover, setCloseHover] = useState(false);

  return (
    <div
      style={{
        padding: "16px 16px 7px",
        flexShrink: 0,
        backgroundColor: "var(--tertiary-bg)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div>
            <div style={{ marginBottom: "3px", display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  fontWeight: 700,
                  fontSize: "16px",
                  color: "var(--primary-text)",
                  letterSpacing: "0.01em",
                }}
              >
                Accounts
              </span>

            </div>
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: "var(--secondary-text)",
                opacity: 0.7,
                lineHeight: 1.4,
              }}
            >
              Manage AI vendor accounts
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          onMouseEnter={() => setCloseHover(true)}
          onMouseLeave={() => setCloseHover(false)}
          style={{
            padding: "5px",
            borderRadius: "6px",
            flexShrink: 0,
            backgroundColor: closeHover
              ? "var(--vscode-inputValidation-errorBackground, rgba(239,68,68,0.12))"
              : "rgba(128,128,128,0.1)",
            border: "none",
            color: closeHover
              ? "var(--vscode-errorForeground)"
              : "var(--secondary-text)",
            cursor: "pointer",
            transition: "all 0.15s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          title="Close Accounts"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default AccountPanelHeader;