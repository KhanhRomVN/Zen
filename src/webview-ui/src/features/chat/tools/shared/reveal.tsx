/**
 * ------------------------------------------------------------------
 * Reveal
 * ------------------------------------------------------------------
 * Component hiện/ẩn nội dung có animation, giữ children mounted trong lúc thu lại.
 *
 * Main features:
 * - Reveal : Bọc children với animation mở/đóng
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import "./reveal.css";
import React from "react";

const REVEAL_DURATION_MS = 200;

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
      <div className="rv-inner">{children}</div>
    </div>
  );
};