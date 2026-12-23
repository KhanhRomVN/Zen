/**
 * ------------------------------------------------------------------
 * useCollapseSections
 * ------------------------------------------------------------------
 * Quản lý tập các section đang được thu gọn trong chat.
 *
 * Main features:
 * - toggleCollapse()       : Bật/tắt trạng thái thu gọn của một section
 * - setInitiallyCollapsed(): Thu gọn sẵn một danh sách section
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useCallback, useRef } from "react";

// ─── Hook ───────────────────────────────────────────────────────────────
export const useCollapseSections = () => {
  // ── Refs ──


  // ── State ──
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    new Set(),
  );

  // ── Callbacks ──
  const toggleCollapse = useCallback((sectionId: string) => {

    setCollapsedSections((prev) => {
      const newSet = new Set(prev);
      const wasCollapsed = newSet.has(sectionId);

      if (wasCollapsed) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }

      return newSet;
    });
  }, []);

  const setInitiallyCollapsed = useCallback((sections: string[]) => {
    setCollapsedSections((prev) => {
      const newSet = new Set(prev);
      sections.forEach((section) => newSet.add(section));
      return newSet;
    });
  }, []);

  return {
    collapsedSections,
    setCollapsedSections,
    toggleCollapse,
    setInitiallyCollapsed,
  };
};
