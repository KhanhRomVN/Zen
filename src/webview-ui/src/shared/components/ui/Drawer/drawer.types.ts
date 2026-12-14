import type React from "react";

export interface DrawerHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose: () => void;
  /** Có truyền → hiện nút mũi tên trái ở đầu header để quay lại view trước. */
  onBack?: () => void;
}

export interface DrawerProps
  extends Omit<DrawerHeaderProps, "title" | "description"> {
  open?: boolean;
  title?: React.ReactNode;
  description?: React.ReactNode;
  height?: string;
  maxHeight?: string;
  showHandle?: boolean;
  closeOnBackdrop?: boolean;
  zIndex?: number;
  portal?: boolean;
  children?: React.ReactNode;
}