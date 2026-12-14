// Định dạng file hội thoại, khớp ConversationStorage của Phantoma
const MESSAGE_META_KEYS = ["providerId", "modelId", "accountId", "websiteUrl", "email", "conversationId"];

const defined = (obj: Record<string, any>) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

const nonEmpty = (obj: any) => (obj && Object.keys(obj).length > 0 ? obj : undefined);

export function toDiskConversation(conversationId: string, pending: any, existing: any): any {
  const old = Array.isArray(existing) ? {} : existing || {};
  const oldMeta = old.metadata || {};
  const meta = defined(pending.metadata || {});
  const messages: any[] = (pending.messages || []).filter((m: any) => !m.isCancelled);
  const lastOf = (key: string) => [...messages].reverse().find((m) => m[key])?.[key];
  if (meta.title === "New Conversation" && oldMeta.title) delete meta.title;

  const metadata: any = {
    ...oldMeta,
    ...meta,
    id: conversationId,
    providerConversationId:
      pending.backendConversationId ?? lastOf("conversationId") ?? oldMeta.providerConversationId ?? old.backendConversationId,
    providerId: lastOf("providerId") ?? oldMeta.providerId,
    modelId: lastOf("modelId") ?? oldMeta.modelId,
    websiteUrl: lastOf("websiteUrl") ?? oldMeta.websiteUrl,
    email: lastOf("email") ?? oldMeta.email,
    account_id: lastOf("accountId") ?? oldMeta.account_id ?? "",
    createdAt: oldMeta.createdAt ?? meta.createdAt ?? Date.now(),
    messageCount: messages.length,
  };
  delete metadata.conversationOverrides;

  return defined({
    messages: messages.map((m) => {
      const rest = { ...m };
      MESSAGE_META_KEYS.forEach((key) => delete rest[key]);
      return { ...rest, token_usage: m.tokenUsage ?? m.token_usage };
    }),
    metadata,
    toolOutputs: nonEmpty({ ...old.toolOutputs, ...pending.toolOutputs }),
    questionAnswers: old.questionAnswers,
    singleLineReviewActions: nonEmpty({ ...old.singleLineReviewActions, ...pending.singleLineReviewActions }),
    conversationFileStats: pending.conversationFileStats ?? old.conversationFileStats,
  });
}

export function fromDiskConversation(raw: any): any {
  if (Array.isArray(raw)) return { messages: raw };
  const meta = raw.metadata || {};
  const backendConversationId = meta.providerConversationId ?? raw.providerConversationId ?? raw.backendConversationId;
  return {
    messages: (raw.messages || []).map((m: any) =>
      m.role === "user" || m.role === "assistant"
        ? {
            ...m,
            providerId: m.providerId ?? meta.providerId,
            modelId: m.modelId ?? meta.modelId,
            accountId: m.accountId ?? (meta.account_id || undefined),
            websiteUrl: m.websiteUrl ?? meta.websiteUrl,
            email: m.email ?? meta.email,
            conversationId: m.conversationId ?? backendConversationId,
          }
        : m,
    ),
    metadata: meta,
    backendConversationId,
    toolOutputs: raw.toolOutputs,
    questionAnswers: raw.questionAnswers,
    singleLineReviewActions: raw.singleLineReviewActions,
    conversationFileStats: raw.conversationFileStats,
  };
}