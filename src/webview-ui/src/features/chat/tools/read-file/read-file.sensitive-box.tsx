import React from "react";
import { ShieldAlert } from "lucide-react";
import { useSensitiveReadStore } from "@/features/chat/stores/sensitive_read.store";

const ACCENT = "var(--vscode-editorWarning-foreground, #f97316)";
const MONO = "var(--vscode-editor-font-family, monospace)";

const fileName = (filePath: string) =>
  filePath.replace(/\\/g, "/").split("/").pop() || filePath;

/** Hộp xin phép đọc file nhạy cảm, nằm ngoài danh sách tool. */
const SensitiveReadBox: React.FC<{ messageId: string }> = ({ messageId }) => {
  const pending = useSensitiveReadStore((state) => state.pending);
  const entries = Object.entries(pending).filter(([actionId]) =>
    actionId.startsWith(`${messageId}-action-`),
  );

  if (entries.length === 0) return null;

  return (
    <>
      <style>{`
        .sr-btn { border: none; border-radius: 4px; padding: 4px 10px; font-size: 12px; cursor: pointer; background: transparent; color: var(--secondary-text); transition: color 0.15s ease, background 0.15s ease; }
        .sr-btn:hover { color: var(--primary-text); background: color-mix(in srgb, var(--primary-text) 8%, transparent); }
        .sr-btn-primary { color: ${ACCENT}; background: color-mix(in srgb, ${ACCENT} 14%, transparent); }
        .sr-btn-primary:hover { color: ${ACCENT}; background: color-mix(in srgb, ${ACCENT} 24%, transparent); }
      `}</style>
      {entries.map(([actionId, { filePath, decide }]) => (
        <div
          key={actionId}
          style={{
            marginTop: "var(--spacing-xs)",
            padding: "2px 0 2px 12px",
            borderLeft: `2px solid ${ACCENT}`,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            fontSize: "12px",
            color: "var(--primary-text)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              color: ACCENT,
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            <ShieldAlert size={14} />
            <span>Sensitive file access</span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              flexWrap: "wrap",
              gap: "6px",
              minWidth: 0,
            }}
          >
            <span style={{ color: "var(--secondary-text)" }}>Read</span>
            <code style={{ fontFamily: MONO }}>{fileName(filePath)}</code>
            <span
              title={filePath}
              style={{
                fontFamily: MONO,
                color: "var(--secondary-text)",
                wordBreak: "break-all",
              }}
            >
              ({filePath})
            </span>
          </div>

          <div
            style={{
              padding: "6px 10px",
              borderRadius: "4px",
              outline: `1px dashed ${ACCENT}`,
              outlineOffset: "-1px",
              color: "var(--secondary-text)",
              lineHeight: 1.5,
            }}
          >
            This file may hold API keys and secrets. Its contents will be sent to
            the model.
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px" }}>
            <button className="sr-btn" onClick={() => decide(false)}>
              Deny
            </button>
            <button className="sr-btn" onClick={() => decide(true, true)}>
              Allow For Session
            </button>
            <button
              className="sr-btn sr-btn-primary"
              onClick={() => decide(true)}
            >
              Allow Once
            </button>
          </div>
        </div>
      ))}
    </>
  );
};

export default SensitiveReadBox;