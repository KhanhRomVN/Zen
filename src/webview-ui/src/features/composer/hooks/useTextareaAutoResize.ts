import * as React from "react";
export const useTextareaAutoResize = (
  textareaRef: React.RefObject<HTMLTextAreaElement>,
  message: string,
) => {
  const rafIdRef = React.useRef<number | null>(null);
  const resizeCountRef = React.useRef(0);
  const lastResizeTime = React.useRef(performance.now());

  React.useEffect(() => {
    resizeCountRef.current += 1;
    const msgLength = message?.length || 0;
    const now = performance.now();
    const timeSinceLastResize = now - lastResizeTime.current;

    // Cancel any pending resize
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
    }

    // 🚀 OPTIMIZATION: Skip auto-resize for very large text (>50k chars)
    // Let it use fixed max height with scroll instead
    const isVeryLargeText = msgLength > 50000;

    if (isVeryLargeText) {
      const el = textareaRef.current;
      if (el) {
        el.style.height = "240px"; // max height
        el.style.overflowY = "auto";
      }
      lastResizeTime.current = performance.now();
      return;
    }

    // Schedule resize in next animation frame for normal text
    rafIdRef.current = requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;

      el.style.height = "auto";
      const maxHeight = 240;
      el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
      el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";

      rafIdRef.current = null;
      lastResizeTime.current = performance.now();
    });

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [message, textareaRef]);
};
