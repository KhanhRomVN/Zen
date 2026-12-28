/**
 * ------------------------------------------------------------------
 * useTextareaHandlers
 * ------------------------------------------------------------------
 * Các handler ổn định (đọc callback qua ref) cho textarea của composer:
 * thay đổi nội dung, phím tắt và mở ảnh đính kèm.
 *
 * Main features:
 * - handleTextareaChange() : Cập nhật message, debounce checkMentions
 * - handleKeyDown()        : Chuyển phím tới handler draft (undo/redo)
 * - handleOpenImage()      : Mở ảnh tạm trong extension host
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useCallback, useRef, useEffect } from 'react';

// ── Services ──
import { extensionService } from '@/shared/platform/extension.service';

// ─── Interfaces ─────────────────────────────────────────────────────────
interface UseTextareaHandlersProps {
  setMessage: (value: string) => void;
  checkMentions?: (value: string) => void;
  handleDraftKeyDown: (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    checkMentions: (value: string) => void,
  ) => void;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export const useTextareaHandlers = ({
  setMessage,
  checkMentions,
  handleDraftKeyDown,
}: UseTextareaHandlersProps) => {
  // ── Refs ──

  const checkMentionsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setMessageTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkMentionsRef = useRef(checkMentions);
  const handleDraftKeyDownRef = useRef(handleDraftKeyDown);
  const setMessageRef = useRef(setMessage);

  useEffect(() => {
    checkMentionsRef.current = checkMentions;
    handleDraftKeyDownRef.current = handleDraftKeyDown;
    setMessageRef.current = setMessage;
  }, [checkMentions, handleDraftKeyDown, setMessage]);


  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      const hasAtSymbol = value.includes('@');
      const isVeryLargeText = value.length > 50000;

      if (isVeryLargeText) {
        if (setMessageTimeoutRef.current) {
          clearTimeout(setMessageTimeoutRef.current);
        }

        setMessageTimeoutRef.current = setTimeout(() => {
          setMessageRef.current(value);
        }, 150);
      } else {
        // Update message state immediately for responsive UI (normal text)
        setMessageRef.current(value);
      }

      // Debounce expensive checkMentions operation
      if (checkMentionsTimeoutRef.current) {
        clearTimeout(checkMentionsTimeoutRef.current);
      }

      // Only run checkMentions if user is actually typing "@" symbol
      // Skip for very large text to avoid performance issues
      if (hasAtSymbol && !isVeryLargeText) {
        checkMentionsTimeoutRef.current = setTimeout(() => {
          checkMentionsRef.current?.(value);
        }, 150); // 150ms debounce - responsive but not laggy
      }
    },
    [], // 🚀 Empty deps - stable reference, reads latest callbacks from refs
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      handleDraftKeyDownRef.current(e, checkMentionsRef.current ?? (() => {}));
    },
    [], // 🚀 Empty deps - stable reference, reads latest callbacks from refs
  );

  const handleOpenImage = useCallback((file: any) => {
    const hostApi = extensionService;
    if (hostApi) {
      hostApi.postMessage({
        command: 'openTempImage',
        content: file.content,
        filename: file.name,
      });
    }
  }, []);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (checkMentionsTimeoutRef.current) {
        clearTimeout(checkMentionsTimeoutRef.current);
      }
      if (setMessageTimeoutRef.current) {
        clearTimeout(setMessageTimeoutRef.current);
      }
    };
  }, []);

  return {
    handleTextareaChange,
    handleKeyDown,
    handleOpenImage,
  };
};
