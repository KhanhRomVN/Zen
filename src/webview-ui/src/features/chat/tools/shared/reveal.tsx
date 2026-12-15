import React from "react";

const REVEAL_DURATION_MS = 200;

const REVEAL_CSS = `
.rv-wrap { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows ${REVEAL_DURATION_MS}ms ease, opacity ${REVEAL_DURATION_MS}ms ease; }
.rv-wrap.open { grid-template-rows: 1fr; opacity: 1; }
.rv-inner { min-height: 0; overflow: hidden; }
@media (prefers-reduced-motion: reduce) { .rv-wrap { transition: none; } }
`;

interface RevealProps {
  open: boolean;
  children: React.ReactNode;
}

/** Hiện/ẩn có animation: giữ children mounted trong lúc thu lại rồi mới unmount. */
export const Reveal: React.FC<RevealProps> = ({ open, children }) => {
  const [mounted, setMounted] = React.useState(open);
  const [shown, setShown] = React.useState(open);

  React.useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() =>
        requestAnimationFrame(() => setShown(true)),
      );
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
    const timer = setTimeout(() => setMounted(false), REVEAL_DURATION_MS + 20);
    return () => clearTimeout(timer);
  }, [open]);

  if (!mounted) return null;
  return (
    <div className={`rv-wrap${shown ? " open" : ""}`}>
      <style>{REVEAL_CSS}</style>
      <div className="rv-inner">{children}</div>
    </div>
  );
};