import * as React from "react";
import { getFaviconUrl } from "@/shared/utils/favicon.util";

type BadgeProvider = {
  provider_id: string;
  provider_name?: string;
  website?: string;
};

type Props = {
  providers: BadgeProvider[];
  activeId: string | null;
  onSelect: (filter: { key: string; ids: string[] } | null) => void;
};

const OTHER_KEY = "__other__";

const GAP = 6;

const badgeStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  flexShrink: 0,
  height: "22px",
  padding: "0 8px",
  fontSize: "11px",
  fontWeight: 600,
  whiteSpace: "nowrap",
  border: "none",
  borderRadius: "6px",
  backgroundColor: "rgba(128, 128, 128, 0.12)",
  color: "var(--primary-text)",
  cursor: "pointer",
};

const BadgeContent = ({ provider }: { provider: BadgeProvider }) => (
  <>
    {provider.website && (
      <img
        src={getFaviconUrl(provider.website)}
        alt=""
        style={{ width: "12px", height: "12px", objectFit: "contain" }}
      />
    )}
    {provider.provider_name || provider.provider_id}
  </>
);

const activeBadgeStyle: React.CSSProperties = {
  ...badgeStyle,
  outline: "1px dashed var(--vscode-button-background, #0e639c)",
  outlineOffset: "-1px",
};

export const ProviderBadgeBar = ({ providers, activeId, onSelect }: Props) => {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const measureRef = React.useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = React.useState(providers.length);

  React.useLayoutEffect(() => {
    const row = rowRef.current;
    const measure = measureRef.current;
    if (!row || !measure) return;

    const update = () => {
      const widths = Array.from(measure.children).map(
        (el) => (el as HTMLElement).offsetWidth,
      );
      const otherWidth = widths.pop() ?? 0;
      const total = widths.reduce((sum, w) => sum + w + GAP, -GAP);
      if (total <= row.clientWidth) {
        setVisibleCount(widths.length);
        return;
      }
      let used = otherWidth;
      let count = 0;
      while (
        count < widths.length &&
        used + widths[count] + GAP <= row.clientWidth
      ) {
        used += widths[count] + GAP;
        count++;
      }
      setVisibleCount(count);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(row);
    return () => observer.disconnect();
  }, [providers]);

  if (!providers.length) return null;



  return (
    <div style={{ position: "relative", flexShrink: 0, padding: "8px 12px" }}>
      <div style={{ position: "relative", overflow: "hidden" }}>
        <div
          ref={rowRef}
          style={{ display: "flex", flexWrap: "nowrap", gap: GAP }}
        >
          {providers.slice(0, visibleCount).map((p) => (
            <button
              key={p.provider_id}
              style={p.provider_id === activeId ? activeBadgeStyle : badgeStyle}
              onClick={() =>
                onSelect(
                  p.provider_id === activeId
                    ? null
                    : { key: p.provider_id, ids: [p.provider_id] },
                )
              }
            >
              <BadgeContent provider={p} />
            </button>
          ))}
          {visibleCount < providers.length && (
            <button
              style={activeId === OTHER_KEY ? activeBadgeStyle : badgeStyle}
              onClick={() =>
                onSelect(
                  activeId === OTHER_KEY
                    ? null
                    : {
                        key: OTHER_KEY,
                        ids: providers
                          .slice(visibleCount)
                          .map((p) => p.provider_id),
                      },
                )
              }
            >
              Other
            </button>
          )}
        </div>
        <div
          ref={measureRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            display: "flex",
            visibility: "hidden",
            pointerEvents: "none",
          }}
        >
          {providers.map((p) => (
            <span key={p.provider_id} style={badgeStyle}>
              <BadgeContent provider={p} />
            </span>
          ))}
          <span style={badgeStyle}>Other</span>
        </div>
      </div>

    </div>
  );
};