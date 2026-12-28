/**
 * ------------------------------------------------------------------
 * useChatUIState
 * ------------------------------------------------------------------
 * Quản lý toàn bộ state liên quan đến UI của chat: tìm kiếm, tạm dừng
 * auto-scroll, các modal/dropdown và project context.
 *
 * Main features:
 * - State tìm kiếm (isSearchOpen, searchQuery)
 * - State tạm dừng auto-scroll
 * - State modal/dropdown (project structure, changes, project context)
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useRef } from "react";

// ─── Hook ───────────────────────────────────────────────────────────────
export const useChatUIState = () => {
  // ── Refs ──

  // ── State ──
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [autoScrollPaused, setAutoScrollPaused] = useState(false);
  const [showProjectStructureDrawer, setShowProjectStructureDrawer] =
    useState(false);
  const [showChangesDropdown, setShowChangesDropdown] = useState(false);
  const [showProjectContextModal, setShowProjectContextModal] = useState(false);
  const [projectContext, setProjectContext] = useState<any>(null);

  return {
    // Search
    isSearchOpen,
    setIsSearchOpen,
    searchQuery,
    setSearchQuery,

    // Scroll
    autoScrollPaused,
    setAutoScrollPaused,

    // Modals & Dropdowns
    showProjectStructureDrawer,
    setShowProjectStructureDrawer,
    showChangesDropdown,
    setShowChangesDropdown,
    showProjectContextModal,
    setShowProjectContextModal,

    // Project context
    projectContext,
    setProjectContext,
  };
};
