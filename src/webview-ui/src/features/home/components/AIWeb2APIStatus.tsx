import React, { useEffect } from "react";
import { useAIWeb2API } from "../hooks/useAIWeb2API";

const muted = "var(--vscode-descriptionForeground, #888)";

const AIWeb2APIStatus: React.FC = () => {
  const { state, pending, error, kill, refresh } = useAIWeb2API("");
  const running = state?.running;

  useEffect(() => {
    if (!running) return;
    window.dispatchEvent(new CustomEvent("aiweb2api-url", { detail: `http://localhost:${running.port}` }));
  }, [running?.port]);

  useEffect(() => {
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: muted }}>
      <span
        style={{
          width: "6px",
          height: "6px",
          borderRadius: "50%",
          backgroundColor: running ? "var(--vscode-testing-iconPassed, #3fb950)" : muted,
        }}
      />
      <span>
        AIWeb2API{" "}
        {running ? `:${running.port}${running.version ? ` · ${running.version}` : ""}` : "offline"}
      </span>
      {running && (
      <button
        type="button"
        title="Kill AIWeb2API"
        aria-label="Kill AIWeb2API"
        disabled={!!pending}
        onClick={kill}
        style={{
          display: "inline-flex",
          padding: "3px",
          background: "transparent",
          border: "none",
          borderRadius: "4px",
          color: "var(--vscode-errorForeground, #f85149)",
          cursor: "pointer",
          opacity: pending ? 0.4 : 1,
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2v10M18.4 6.6a9 9 0 1 1-12.8 0" />
        </svg>
      </button>
      )}
      {error && <span style={{ color: "var(--vscode-errorForeground, #f85149)" }}>{error}</span>}
    </div>
  );
};

export default AIWeb2APIStatus;