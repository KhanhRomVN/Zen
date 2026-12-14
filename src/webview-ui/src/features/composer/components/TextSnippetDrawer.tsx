import React, { useEffect } from "react";
import { Drawer } from "@/shared/components/ui/Drawer";

interface TextSnippetDrawerProps {
  isOpen: boolean;
  content: string;
  onClose: () => void;
}

const TextSnippetDrawer: React.FC<TextSnippetDrawerProps> = ({
  isOpen,
  content,
  onClose,
}) => {
  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  // Prevent body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const drawerContent = (
    <>
      <Drawer
        portal
        open={isOpen}
        onClose={onClose}
        zIndex={99998}
        height="auto"
        maxHeight="70vh"
        title="Text Snippet"
        description="Large pasted text content"
      >
        {/* Content */}
        <div
          style={{
            flex: 1,
            overflow: "auto",
            padding: "16px",
          }}
        >
          <pre
            style={{
              margin: 0,
              fontFamily: "var(--vscode-editor-font-family, 'Courier New', monospace)",
              fontSize: "11px",
              lineHeight: "1.5",
              color: "var(--vscode-editor-foreground, #d4d4d4)",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {content}
          </pre>
        </div>
      </Drawer>
    </>
  );

  return drawerContent;
};

export default TextSnippetDrawer;
