import React from "react";
import { CircleDot } from "lucide-react";
import {
  useQueuedMessageStore,
  type QueuedMessage,
} from "../stores/queued_message.store";

interface QueuedMessageBarProps {
  conversationId: string | null;
  onRestore: (item: QueuedMessage) => void;
}

const QueuedMessageBar: React.FC<QueuedMessageBarProps> = ({
  conversationId,
  onRestore,
}) => {
  const key = conversationId ?? "";
  const queued = useQueuedMessageStore((s) => s.queued[key]);
  if (!queued) return null;

  const handleClick = () => {
    const item = useQueuedMessageStore.getState().take(key);
    if (item) onRestore(item);
  };

  return (
    <div
      onClick={handleClick}
      title="Click để xóa khỏi hàng đợi và đưa về ô nhập"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        padding: "6px 10px",
        marginBottom: "6px",
        border: "1px dashed var(--vscode-widget-border, rgba(255, 255, 255, 0.08))",
        borderRadius: "6px",
        cursor: "pointer",
        userSelect: "none",
        color: "var(--secondary-text)",
        fontSize: "11px",
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
        <CircleDot size={12} />
        Queued · sẽ gửi kèm request tiếp theo
      </span>
      <span
        style={{
          fontSize: "12px",
          color: "var(--primary-text)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {queued.text.split("\n").find((l) => l.trim()) ?? ""}
      </span>
    </div>
  );
};

export default QueuedMessageBar;