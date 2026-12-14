import { extensionService } from '@/shared/platform/extension.service';
import { Message } from '../types/message.types';
import { ConversationCache } from './conversation_cache.service';
import { ChatSession } from '../types/chat.types';
import { ProviderConnectionStore } from '../stores/provider_connection.store';

const STORAGE_PREFIX = 'zen-chat';

export interface ChatMetadata {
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
  /** Per-conversation override: bật/tắt SKILL trong system prompt */
  useSkillEnabled?: boolean;
  /** Per-conversation override: format tool calls — 'xml' (default) hoặc 'json' */
  toolFormat?: 'xml' | 'json';
  workflowAgentId?: string | null;
  connectionType?: string;
}

export const calculateTokens = (text: string): number => {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
};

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
  singleLineReviewActions?: Record<string, { action: any; actionId: string; messageId: string }>,
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
  },
  skipSave: boolean = false,
  conversationOverrides?: {
    useSkillEnabled?: boolean;
    toolFormat?: 'xml' | 'json';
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
    let existingSingleLineReviewActions:
      Record<string, { action: any; actionId: string; messageId: string }> | undefined;
    let existingUseSkillEnabled: boolean | undefined;
    let existingToolFormat: 'xml' | 'json' | undefined;

    let existingWorkflowAgentId: string | null | undefined;
    let existingConnectionType: string | undefined;
    let existingFileStats: typeof conversationFileStats;

    const cached = ConversationCache.get(convId);
    if (cached) {
      existingToolOutputs = cached.toolOutputs;
      existingSingleLineReviewActions = cached.singleLineReviewActions;
      existingBackendConversationId = cached.backendConversationId;
    }

    try {
      const existingData = await storage.get(key, false);
      if (existingData && existingData.value) {
        const parsed = JSON.parse(existingData.value);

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
        if (
          !existingSingleLineReviewActions &&
          parsed.singleLineReviewActions &&
          Object.keys(parsed.singleLineReviewActions).length > 0
        ) {
          existingSingleLineReviewActions = parsed.singleLineReviewActions;
        }
      }
    } catch (error) {}

    const messagesToSave = messages.map((m) => ({ ...m }));

    const mergedToolOutputs =
      toolOutputs && Object.keys(toolOutputs).length > 0
        ? { ...(existingToolOutputs || {}), ...toolOutputs }
        : existingToolOutputs || undefined;

    const mergedSingleLineReviewActions =
      singleLineReviewActions && Object.keys(singleLineReviewActions).length > 0
        ? {
            ...(existingSingleLineReviewActions || {}),
            ...singleLineReviewActions,
          }
        : existingSingleLineReviewActions || undefined;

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
      singleLineReviewActions: mergedSingleLineReviewActions,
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
          ProviderConnectionStore.get(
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
        singleLineReviewActions: mergedSingleLineReviewActions,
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
      singleLineReviewActions: mergedSingleLineReviewActions,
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

  return new Promise((resolve) => {
    extensionService.postMessage({
      command: 'deleteConversation',
      conversationId: conversationId,
    });
    resolve(true);
  });
};
