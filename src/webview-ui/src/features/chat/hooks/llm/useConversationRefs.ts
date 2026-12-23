/**
 * ------------------------------------------------------------------
 * useConversationRefs
 * ------------------------------------------------------------------
 * Gom các ref dùng chung cho một cuộc hội thoại chat: danh sách message,
 * id hội thoại, model/account gần nhất, abort controller và các bộ đếm.
 *
 * Main features:
 * - Giữ messagesRef và các id hội thoại (local/backend)
 * - Giữ model/account đã dùng gần nhất và abortControllerRef
 * - Cung cấp các bộ đếm render/request phục vụ debug
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useRef } from "react";

// ── Types ──
import { Message } from "../../types/chat/message.types";

// ─── Hook ───────────────────────────────────────────────────────────────
export const useConversationRefs = () => {
  // ── Refs ──
  const messagesRef = useRef<Message[]>([]);
  const currentConversationIdRef = useRef<string>("");
  const backendConversationIdRef = useRef<string>("");
  const lastUsedModelRef = useRef<any>(null);
  const lastUsedAccountRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const qwenParentIdRef = useRef<string | undefined>(undefined);
  const userRequestCountRef = useRef<number>(0);
  const prevDepsRef = useRef<any>({});

  return {
    messagesRef,
    currentConversationIdRef,
    backendConversationIdRef,
    lastUsedModelRef,
    lastUsedAccountRef,
    abortControllerRef,
    qwenParentIdRef,
    userRequestCountRef,
    prevDepsRef,
  };
};
