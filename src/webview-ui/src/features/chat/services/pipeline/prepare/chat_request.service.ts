/**
 * ------------------------------------------------------------------
 * Chat Request Service
 * ------------------------------------------------------------------
 * Chuẩn bị model, account, lịch sử và file cho request.
 *
 * Main functions:
 * - resolveModelAndAccount
 * - hasModelOrAccountSwitched
 * - uploadLocalFiles
 * - prepareHistory
 * - prepareRequestData
 * ------------------------------------------------------------------
 */

import type { Message } from "../../../types/chat/message.types";

interface RefFileId {
  file_id: string;
  conversation_id?: string;
  url: string;
  type?: string;
  name?: string;
  file_type?: string;
}

const NON_UPLOAD_ID_PREFIXES = ['attached-', 'skill-', 'terminal-', 'snippet-', 'external-'];

interface ResolveModelAndAccountParams {
  model: any;
  account: any;
  lastModel: any;
  lastAccount: any;
  history: Message[];
}

export const resolveModelAndAccount = ({
  model,
  account,
  lastModel,
  lastAccount,
  history,
}: ResolveModelAndAccountParams): { finalModel: any; finalAccount: any } => {
  let finalModel = model || lastModel;
  let finalAccount = account || lastAccount;

  // History fallback for truly fresh session
  if (!finalModel) {
    const lastMetadataMsg = [...history]
      .reverse()
      .find((m) => m.role === 'assistant' && m.providerId && m.modelId);
    if (lastMetadataMsg) {
      finalModel = {
        id: lastMetadataMsg.modelId!,
        providerId: lastMetadataMsg.providerId!,
      };
    }
  }

  if (!finalAccount) {
    const lastMetadataMsg = [...history]
      .reverse()
      .find((m) => m.role === 'assistant' && m.accountId);
    if (lastMetadataMsg?.accountId) {
      finalAccount = { id: lastMetadataMsg.accountId };
    }
  }

  return { finalModel, finalAccount };
};

interface SwitchParams {
  skipFirstRequestLogic?: boolean;
  oldModel: any;
  finalModel: any;
  oldAccount: any;
  finalAccount: any;
}

export const hasModelOrAccountSwitched = ({
  skipFirstRequestLogic,
  oldModel,
  finalModel,
  oldAccount,
  finalAccount,
}: SwitchParams): boolean => {
  if (skipFirstRequestLogic) return false;
  const modelSwitched =
    oldModel &&
    finalModel &&
    (oldModel.id !== finalModel.id || oldModel.providerId !== finalModel.providerId);
  const accountSwitched = oldAccount && finalAccount && oldAccount.id !== finalAccount.id;
  return Boolean(modelSwitched || accountSwitched);
};

export const uploadLocalFiles = async (
  files: any[] | undefined,
  finalAccount: any,
  upload: (files: any[], accountId: string, conversationId?: string) => Promise<RefFileId[]>,
  conversationId?: string,
): Promise<RefFileId[]> => {
  const localFiles = files
    ? files.filter((f: any) => !NON_UPLOAD_ID_PREFIXES.some((prefix) => f.id?.startsWith(prefix)))
    : [];
  if (localFiles.length === 0) return [];

  if (!finalAccount?.id) {
    console.error(
      `[Zen] No active account selected for file upload | finalAccount=${JSON.stringify(finalAccount)}`,
    );
    throw new Error('No active account selected for file upload');
  }

  try {
    return await upload(localFiles, finalAccount.id, conversationId);
  } catch (uploadErr) {
    console.error(`[Zen] Upload failed with error:`, uploadErr);
    console.error(
      `[Zen] Upload error stack:`,
      uploadErr instanceof Error ? uploadErr.stack : 'No stack',
    );
    throw uploadErr;
  }
};

interface PrepareHistoryOptions {
  skipFirstRequestLogic?: boolean;
  userAction?: string;
  editMessageId?: string;
}

export const prepareHistory = (
  messages: Message[],
  { skipFirstRequestLogic, userAction, editMessageId }: PrepareHistoryOptions,
): { history: Message[]; trimmed: boolean } => {
  const active = messages.filter((m) => !m.isCancelled);
  let history = active;
  const isEditFlow = userAction === "edit";

  // Qwen edit/regenerate: chỉ giữ tới hết message user được sửa, server tự xoá phần con.
  if (isEditFlow && editMessageId) {
    const editIdx = history.findIndex(
      (m) => m.role === "user" && m.providerFid === editMessageId,
    );
    if (editIdx !== -1) history = history.slice(0, editIdx + 1);
  }

  if (!skipFirstRequestLogic && !isEditFlow && history.length > 0) {
    const lastMsg = history[history.length - 1];
    // User chưa có trả lời → bỏ; assistant lỗi → bỏ cả request trước nó.
    if (lastMsg.role === "user") history = history.slice(0, -1);
    else if (lastMsg.role === "assistant" && lastMsg.isError) history = history.slice(0, -2);
  }

  // slice luôn tạo mảng mới, kể cả khi cắt ở cuối mà độ dài không đổi (edit message cuối).
  return { history, trimmed: history !== active };
};

type UploadArgs = Parameters<typeof uploadLocalFiles>;

interface PrepareRequestParams {
  providerId: string | undefined;
  files: UploadArgs[0];
  account: UploadArgs[1];
  uploadFiles: UploadArgs[2];
  messages: Message[];
  chatUuid: string;
  backendConversationIdRef: { readonly current: string };
}

export const prepareRequestData = async ({
  providerId,
  files,
  account,
  uploadFiles,
  messages,
  chatUuid,
  backendConversationIdRef,
}: PrepareRequestParams) => {
  // ASSUMED: provider Claude cần cùng một conversationId cho upload và stream; lượt đầu dùng chatUuid
  const uploadConversationId =
    (providerId ?? "").toLowerCase() === "claude" && files?.length
      ? backendConversationIdRef.current ||
        sessionStorage.getItem(`zen-backend-conv:${chatUuid}`) ||
        chatUuid
      : undefined;

  const refFileIds = await uploadLocalFiles(
    files,
    account,
    uploadFiles,
    uploadConversationId,
  );

  const payloadMessages = messages
    .filter(
      (m) =>
        !m.isError &&
        !(m.role === "assistant" && !m.content && !m.mcpToolCalls?.length),
    )
    .map((m) => ({
      role: m.role,
      content: m.content,
    }));

  const conversationId =
    uploadConversationId ||
    backendConversationIdRef.current ||
    (chatUuid
      ? sessionStorage.getItem(`zen-backend-conv:${chatUuid}`) || undefined
      : undefined);

  return { refFileIds, payloadMessages, conversationId };
};
