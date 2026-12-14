import type { ChromeSource } from "../../hooks/useChromeSources";

interface ChromeSourceTabsProps {
  sources: ChromeSource[];
  activePath?: string;
  onChange: (path: string) => void;
}

// ASSUMED: chỉ hiện danh sách badge khi có từ 2 source trở lên.
export const ChromeSourceTabs: React.FC<ChromeSourceTabsProps> = ({
  sources,
  activePath,
  onChange,
}) => {
  if (sources.length < 2) return null;

  return (
    <div
      role="tablist"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 6,
        flexShrink: 0,
        padding: "0 16px 8px",
      }}
    >
      {sources.map((s) => {
        const active = s.path === activePath;
        return (
          <button
            key={s.path}
            type="button"
            role="tab"
            aria-selected={active}
            title={s.path}
            onClick={() => onChange(s.path)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              height: 22,
              padding: "0 10px",
              border: "none",
              borderRadius: 4,
              cursor: "pointer",
              whiteSpace: "nowrap",
              fontSize: 11.5,
              fontWeight: 500,
              color: active
                ? "var(--vscode-button-background)"
                : "var(--secondary-text)",
              background: active
                ? "color-mix(in srgb, var(--vscode-button-background) 15%, transparent)"
                : "var(--input-bg)",
              outline: active
                ? "1px dashed var(--vscode-button-background)"
                : "none",
              outlineOffset: -1,
              transition: "color .15s ease, background .15s ease",
            }}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
};