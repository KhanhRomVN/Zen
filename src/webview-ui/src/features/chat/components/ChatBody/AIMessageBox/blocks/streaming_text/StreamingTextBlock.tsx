import React, { useLayoutEffect, useRef } from "react";
import { useStreamingPreviewStore } from "@/features/chat/stores/streamingPreviewStore";

const StreamingTextBlock: React.FC = () => {
  const content = useStreamingPreviewStore((state) => state.content);
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [content]);

  if (!content) return null;

  return (
    <div
      ref={containerRef}
      style={{
        marginTop: "4px",
        marginBottom: "4px",
        fontSize: "13px",
        lineHeight: 1.6,
        color: "var(--vscode-descriptionForeground)",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        maxHeight: "300px",
        overflowY: "auto",
        scrollbarWidth: "none",
      }}
    >
      {content}
    </div>
  );
};

export default StreamingTextBlock;