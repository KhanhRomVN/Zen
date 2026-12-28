import { normalizeAgentId } from "../../agents/agent.registry";
import type { ToolFormat } from '@/shared/types/tool-format';
import { useEffect, useRef, useState } from "react";
import { getConversationKey } from "../../services/conversation_storage.service";
import { extensionService } from "@/shared/platform/extension.service";
import type { ChatSession } from "../../types/chat/chat.types";

export interface ConversationOverrides {
  useSkillEnabled?: boolean;
  toolFormat?: ToolFormat;
  workflowAgentId?: string | null;
}

interface UseConversationOverridesOptions {
  currentChat: ChatSession | null;
  initialMessageData:
    | { conversationOverrides?: ConversationOverrides }
    | null
    | undefined;
  setConversationToolFormat: (format: ToolFormat) => void;
}

export const useConversationOverrides = ({
  currentChat,
  initialMessageData,
  setConversationToolFormat,
}: UseConversationOverridesOptions) => {
  const [restoredConversationOverrides, setRestoredConversationOverrides] =
    useState<ConversationOverrides | undefined>(undefined);
  const [conversationTitle, setConversationTitle] = useState<string>("");

  const pendingConversationOverridesRef = useRef<
    ConversationOverrides | undefined
  >(initialMessageData?.conversationOverrides);
  useEffect(() => {
    if (initialMessageData?.conversationOverrides !== undefined) {
      pendingConversationOverridesRef.current =
        initialMessageData.conversationOverrides;
    }
  }, [initialMessageData]);

  useEffect(() => {
    if (restoredConversationOverrides?.toolFormat !== undefined) {
      setConversationToolFormat(restoredConversationOverrides.toolFormat);
    }
  }, [restoredConversationOverrides?.toolFormat]);

  useEffect(() => {
    if (pendingConversationOverridesRef.current?.toolFormat !== undefined) {
      setConversationToolFormat(
        pendingConversationOverridesRef.current.toolFormat,
      );
    }
  }, [initialMessageData]);

  useEffect(() => {
    const convId = (currentChat as any)?.conversationId;
    if (!convId) {
      setRestoredConversationOverrides(undefined);
      return;
    }
    if (initialMessageData) return;

    const loadOverrides = async () => {
      try {
        const storage = (window as any).storage;
        if (!storage) return;
        const key = getConversationKey(
          currentChat?.sessionId ?? -1,
          currentChat?.folderPath ?? null,
          convId,
        );
        const raw = await storage.get(key, false);
        if (raw?.value) {
          const parsed = JSON.parse(raw.value);
          const meta = parsed?.metadata;
          if (
            meta &&
            (meta.useSkillEnabled !== undefined ||
              meta.toolFormat !== undefined ||
              meta.workflowAgentId != null)
          ) {
            setRestoredConversationOverrides({
              useSkillEnabled: meta.useSkillEnabled,
              toolFormat: meta.toolFormat,
              workflowAgentId: normalizeAgentId(meta.workflowAgentId),
            });
          } else {
            setRestoredConversationOverrides(undefined);
          }

        }
      } catch {
        // ignore
      }
    };
    loadOverrides();
  }, [
    currentChat?.sessionId,
    currentChat?.folderPath,
    (currentChat as any)?.conversationId,
    initialMessageData,
  ]);

  useEffect(() => {
    setConversationTitle("");
    const convId = (currentChat as any)?.conversationId;
    if (!convId) return;

    const requestId = `title-${Date.now()}-${Math.random()}`;
    const onResult = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data?.command !== "conversationResult" || data.requestId !== requestId) return;
      extensionService.removeMessageListener(onResult);
      const title = data.data?.metadata?.title;
      if (title && title !== "New Conversation") setConversationTitle(title);
    };
    extensionService.addMessageListener(onResult);
    extensionService.postMessage({ command: "getConversation", conversationId: convId, requestId });
    return () => extensionService.removeMessageListener(onResult);
  }, [currentChat?.sessionId, (currentChat as any)?.conversationId]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data.command === "setConversationTitleResult" && !data.error) {
        if (data.title) setConversationTitle(data.title);
      }
    };
    extensionService.addMessageListener(handler);
    return () => extensionService.removeMessageListener(handler);
  }, []);

  return {
    conversationTitle,
    setConversationTitle,
    restoredConversationOverrides,
    pendingConversationOverridesRef,
  };
};