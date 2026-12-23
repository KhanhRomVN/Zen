/**
 * ------------------------------------------------------------------
 * Chat Request Service
 * ------------------------------------------------------------------
 * Chuẩn bị request gửi LLM (thuần, không React): chọn model/account, phát hiện đổi
 * model/account, upload file local.
 *
 * Main features:
 * - resolveModelAndAccount     : Chọn model/account cuối cùng (có fallback từ lịch sử)
 * - hasModelOrAccountSwitched  : Phát hiện đổi model/account so với lượt trước
 * - uploadLocalFiles           : Upload các file local, trả về ref file ids
 * ------------------------------------------------------------------
 */

import type { Message } from '../../../types/chat/message.types';

export interface RefFileId {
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
  if (!finalModel && !lastModel) {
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

  if (!finalAccount && !lastAccount) {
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