import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, X } from "lucide-react";
import { BACKDROP, SHEET } from "@/shared/motion/motion.presets";
import type { DrawerHeaderProps, DrawerProps } from "./drawer.types";

export const DrawerHeader: React.FC<DrawerHeaderProps> = ({
  title,
  description,
  onClose,
  onBack,
}) => (
  <div
    style={{
      padding: "12px 16px",
      borderBottom: "1px solid var(--border-color)",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexShrink: 0,
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        minWidth: 0,
      }}
    >
      {onBack && (
        <button
          onClick={onBack}
          style={{
            padding: "6px",
            borderRadius: "6px",
            border: "none",
            backgroundColor: "rgba(128,128,128,0.12)",
            color: "var(--secondary-text)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            flexShrink: 0,
            transition: "all 0.2s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = "rgba(128,128,128,0.24)";
            e.currentTarget.style.color = "var(--primary-text)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = "rgba(128,128,128,0.12)";
            e.currentTarget.style.color = "var(--secondary-text)";
          }}
        >
          <ArrowLeft size={16} />
        </button>
      )}
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: "17px",
            fontWeight: 700,
            color: "var(--primary-text)",
          }}
        >
          {title}
        </div>
        {description && (
          <div
            style={{
              fontSize: "13px",
              color: "var(--secondary-text)",
              opacity: 0.7,
              marginTop: "3px",
            }}
          >
            {description}
          </div>
        )}
      </div>
    </div>
    <button
      onClick={onClose}
      style={{
        padding: "6px",
        borderRadius: "6px",
        border: "none",
        backgroundColor: "rgba(128,128,128,0.12)",
        color: "var(--secondary-text)",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        transition: "all 0.2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = "rgba(244, 67, 54, 0.15)";
        e.currentTarget.style.color = "#f44336";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = "rgba(128,128,128,0.12)";
        e.currentTarget.style.color = "var(--secondary-text)";
      }}
    >
      <X size={16} />
    </button>
  </div>
);

export const Drawer: React.FC<DrawerProps> = ({
  portal = false,
  open = true,
  onClose,
  onBack,
  title,
  description,
  height = "70%",
  maxHeight,
  showHandle = false,
  closeOnBackdrop = true,
  zIndex = 200,
  children,
}) => {
  const node = (
  <AnimatePresence>
    {open && (
      <>
        <motion.div
          key="drawer-backdrop"
          {...BACKDROP}
          onClick={closeOnBackdrop ? onClose : undefined}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.35)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            zIndex,
          }}
        />
        <motion.div
          key="drawer-sheet"
          {...SHEET}
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            height,
            maxHeight,
            backgroundColor: "var(--tertiary-bg)",
            borderTop: "1px solid var(--border-color)",
            borderTopLeftRadius: showHandle ? "16px" : 0,
            borderTopRightRadius: showHandle ? "16px" : 0,
            boxShadow: "0 -8px 32px rgba(0,0,0,0.25)",
            zIndex: zIndex + 1,
            display: "flex",
            flexDirection: "column",
          }}
        >
          {showHandle && (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                padding: "10px 0 6px",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: "32px",
                  height: "3px",
                  borderRadius: "2px",
                  backgroundColor: "var(--border-color)",
                }}
              />
            </div>
          )}
          {title && (
            <DrawerHeader
              title={title}
              description={description}
              onClose={onClose}
              onBack={onBack}
            />
          )}
          {children}
        </motion.div>
      </>
    )}
  </AnimatePresence>
  );
  return portal ? createPortal(node, document.body) : node;
};