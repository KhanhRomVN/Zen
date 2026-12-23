import React from "react";
import { useMcpSessionStatus } from "@/features/composer/hooks/useMcpSessionStatus";
import { useMcpBrowserSessionWatch } from "@/features/chat/hooks/api/useMcpBrowserSessionWatch";

interface ComposerSectionProps {
  apiUrl?: string;
  providers?: any[];
  currentModel: any;
  currentAccount: any;
  onRequestPickAccount?: () => void;
  children: React.ReactNode;
}

const ComposerSection: React.FC<ComposerSectionProps> = ({
  apiUrl,
  providers,
  currentModel,
  currentAccount,
  children,
}) => {
  // ASSUMED: providers của Home đã có connection_type từ /v1/providers
  const isMcpProvider =
    providers?.find(
      (p: any) =>
        String(p?.provider_id).toLowerCase() ===
        String(currentModel?.providerId).toLowerCase(),
    )?.connection_type === "mcp";

  const mcpSession = useMcpSessionStatus({
    apiUrl,
    providerId: currentModel?.providerId,
    email: currentAccount?.email,
    profileFolder: currentAccount?.profile_folder,
    enabled: isMcpProvider && !!currentAccount?.id,
  });

  useMcpBrowserSessionWatch({
    apiUrl,
    providerId: currentModel?.providerId,
    email: currentAccount?.email,
    enabled:
      isMcpProvider &&
      !!currentAccount?.email &&
      !!currentModel?.providerId &&
      !mcpSession.isClosed &&
      mcpSession.isVerified,
    onLost: () => {
      console.warn("[ComposerSection] MCP session lost");
    },
  });

  const showClosedNotice = isMcpProvider && !!currentAccount?.id && mcpSession.isClosed;

  return (
    <div style={{ width: "100%", boxSizing: "border-box" }}>
      {children}
      {showClosedNotice && (
        <div
          style={{
            textAlign: "left",
            fontSize: "12px",
            opacity: 0.8,
            padding: "0 4px 12px",
            marginTop: "-6px",
          }}
        >
          The current provider has no browser profile open.{" "}
          <button
            type="button"
            onClick={mcpSession.open}
            disabled={mcpSession.isOpening}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              cursor: mcpSession.isOpening ? "not-allowed" : "pointer",
              textDecoration: "underline",
              color: "var(--accent, #3b82f6)",
              font: "inherit",
            }}
          >
            {mcpSession.isOpening
              ? "Opening browser..."
              : "Open the selected browser profile"}
          </button>
        </div>
      )}
    </div>
  );
};

export default ComposerSection;