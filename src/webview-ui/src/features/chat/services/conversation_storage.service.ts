/**
 * ------------------------------------------------------------------
 * Conversation Service
 * ------------------------------------------------------------------
 * Lưu và xoá hội thoại, kèm helper tạo key.
 *
 * Main functions:
 * - getConversationKey() : Tạo key định danh hội thoại
 * - saveConversation()   : Lưu hội thoại
 * - deleteConversation() : Xoá hội thoại
 * ------------------------------------------------------------------
 */

import type { ToolFormat } from '@/shared/types/tool-format';
import { extensionService } from '@/shared/platform/extension.service';
import { Message } from '../types/chat/message.types';
import { ConversationCache } from '../stores/conversation_cache.store';
import { ChatSession } from '../types/chat/chat.types';
import { ProviderConnectionTypeStore } from '../stores/provider_connection_type.store';

const STORAGE_PREFIX = 'zen-chat';

interface ChatMetadata {
  id: string;
  sessionId: number;
  folderPath: string | null;
  title: string;
  lastModified: number;
  messageCount: number;
  createdAt: number;
  totalRequests: number;
  totalTokenUsage: number;
  uniqueTaskCount?: number;
  useSkillEnabled?: boolean;
  toolFormat?: ToolFormat;
  workflowAgentId?: string | null;
  connectionType?: string;
}

export const getConversationKey = (
  sessionId: number,
  folderPath: string | null,
  conversationId?: string,
): string => {
  if (conversationId && conversationId.startsWith(STORAGE_PREFIX)) {
    return conversationId;
  }

  const safeFolderPath = folderPath || 'global';
  const convId = conversationId || Date.now().toString();
  const fullKey = `${STORAGE_PREFIX}:${sessionId}:${safeFolderPath}:${convId}`;
  return fullKey;
};

export const saveConversation = async (
  sessionId: number,
  folderPath: string | null,
  messages: Message[],
  conversationId?: string,
  currentChat?: ChatSession,
  skipTimestampUpdate?: boolean,
  title?: string,
  backendConversationId?: string,
  toolOutputs?: Record<string, { output: string; isError: boolean; terminalId?: string }>,
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
  },
  skipSave: boolean = false,
  conversationOverrides?: {
    useSkillEnabled?: boolean;
    toolFormat?: ToolFormat;
    workflowAgentId?: string | null;
  },
): Promise<string> => {
  try {
    const storage = (window as any).storage;
    if (!storage) {
      console.warn('[ConversationService] ⚠️ No storage available');
      return '';
    }

    const convId = conversationId || Date.now().toString();
    const key = getConversationKey(sessionId, folderPath, convId);

    const activeMessages = messages.filter((m) => !m.isCancelled);
    const totalRequests = activeMessages.filter((m: Message) => m.role === 'user').length;
    const totalTokenUsage = activeMessages.reduce(
      (sum: number, m: Message) => sum + (m.token_usage || 0),
      0,
    );

    let existingCreatedAt: number | undefined;
    let existingLastModified: number | undefined;
    let existingTitle: string | undefined;
    let existingBackendConversationId: string | undefined;
    let existingToolOutputs:
      Record<string, { output: string; isError: boolean; terminalId?: string }> | undefined;

    let existingUseSkillEnabled: boolean | undefined;
    let existingToolFormat: ToolFormat | undefined;

    let existingWorkflowAgentId: string | null | undefined;
    let existingConnectionType: string | undefined;
    let existingFileStats: typeof conversationFileStats;

    const cached = ConversationCache.get(convId);
    if (cached) {
      existingToolOutputs = cached.toolOutputs;

      existingBackendConversationId = cached.backendConversationId;
    }

    try {
      const existingData = await storage.get(key, false);
      if (existingData && existingData.value) {
        let parsed: any;
        try {
          parsed = JSON.parse(existingData.value);
        } catch (parseError) {
          console.error('[ConversationService] corrupted record, save skipped', key, parseError);
          return convId;
        }

        existingCreatedAt = parsed.metadata?.createdAt;
        existingLastModified = parsed.metadata?.lastModified;
        existingTitle = parsed.metadata?.title;
        existingUseSkillEnabled = parsed.metadata?.useSkillEnabled;
        existingToolFormat = parsed.metadata?.toolFormat;
        existingWorkflowAgentId = parsed.metadata?.workflowAgentId;
        existingConnectionType = parsed.metadata?.connectionType;
        existingFileStats = parsed.conversationFileStats;
        if (!existingBackendConversationId) {
          existingBackendConversationId = parsed.backendConversationId;
        }
        if (
          !existingToolOutputs &&
          parsed.toolOutputs &&
          Object.keys(parsed.toolOutputs).length > 0
        ) {
          existingToolOutputs = parsed.toolOutputs;
        }

      }
    } catch (error) {
      console.warn('[ConversationService] cannot read old record, saving with defaults', key, error);
    }

    const messagesToSave = messages.map((m) => ({ ...m }));

    const mergedToolOutputs =
      toolOutputs && Object.keys(toolOutputs).length > 0
        ? { ...(existingToolOutputs || {}), ...toolOutputs }
        : existingToolOutputs || undefined;


    const resolvedTitle = title || existingTitle || 'New Conversation';
    const resolvedUseSkillEnabled =
      conversationOverrides?.useSkillEnabled ?? existingUseSkillEnabled;
    const resolvedToolFormat = conversationOverrides?.toolFormat ?? existingToolFormat;
    // ─────────────────────────────────────────────────────────────────────

    const data = {
      messages: messagesToSave,
      conversationId: convId,
      backendConversationId: backendConversationId || existingBackendConversationId,
      toolOutputs: mergedToolOutputs,
      conversationFileStats: conversationFileStats || existingFileStats,
      metadata: {
        id: key,
        sessionId,
        folderPath,
        title: resolvedTitle,
        lastModified: skipTimestampUpdate ? existingLastModified || Date.now() : Date.now(),
        messageCount: messages.length,
        createdAt: existingCreatedAt || Date.now(),
        totalRequests,
        totalTokenUsage,
        useSkillEnabled: resolvedUseSkillEnabled,
        toolFormat: resolvedToolFormat,
        workflowAgentId: conversationOverrides?.workflowAgentId ?? existingWorkflowAgentId,
        connectionType:
          ProviderConnectionTypeStore.get(
            [...messages].reverse().find((m) => m.providerId)?.providerId,
          ) ?? existingConnectionType,
      } as ChatMetadata,
    };

    await storage.set(key, JSON.stringify(data), false);

    // Sync conversation state to file JSON (for backend restore)
    // Only save if skipSave is false (default) - this prevents saving during request sending
    if (!skipSave) {
      extensionService.postMessage({
        command: 'saveConversationState',
        conversationId: convId,
        messages: messagesToSave,
        backendConversationId: backendConversationId || existingBackendConversationId,
        toolOutputs: mergedToolOutputs,
        conversationFileStats: conversationFileStats || existingFileStats,
        metadata: data.metadata,
      });
    }

    // Update cache
    const cacheData = {
      messages: messagesToSave,
      conversationId: convId,
      backendConversationId: backendConversationId || existingBackendConversationId,
      toolOutputs: mergedToolOutputs,
      conversationFileStats: conversationFileStats || existingFileStats,
    };
    ConversationCache.set(convId, cacheData);
    return convId;
  } catch (error) {
    console.error(`[ConversationService] ❌ Error saving conversation:`, error);
    return '';
  }
};

export const deleteConversation = async (conversationId?: string): Promise<boolean> => {
  if (!conversationId) return false;

  ConversationCache.delete(conversationId);

  const requestId = `delete-conv-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return new Promise((resolve) => {
    const finish = (success: boolean, reason?: unknown) => {
      extensionService.removeMessageListener(handler);
      clearTimeout(timeoutId);
      if (!success) {
        console.warn('[ConversationService] delete not confirmed', conversationId, reason);
      }
      resolve(success);
    };
    const handler = (event: MessageEvent) => {
      const data = event.data ?? {};
      if (data.command === 'deleteConversationResult' && data.requestId === requestId) {
        finish(!!data.success, data.error);
      }
    };
    const timeoutId = setTimeout(() => finish(false, 'timeout'), 3000);

    extensionService.addMessageListener(handler);
    extensionService.postMessage({
      command: 'deleteConversation',
      conversationId,
      requestId,
    });
  });
};
