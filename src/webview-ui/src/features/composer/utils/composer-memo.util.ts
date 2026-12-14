import type { ComposerProps } from "../types/composer.types";

export const areComposerPropsEqual = (
  prevProps: ComposerProps,
  nextProps: ComposerProps,
) => {
  // Only re-render when essential props change
  // Skip re-render when only message length changes (typing)
  // or when non-essential callbacks change
  const messageSame = prevProps.message === nextProps.message;
  const isProcessingSame = prevProps.isProcessing === nextProps.isProcessing;
  const isStreamingSame = prevProps.isStreaming === nextProps.isStreaming;
  const currentModelSame =
    prevProps.currentModel?.id === nextProps.currentModel?.id;
  const currentAccountSame =
    prevProps.currentAccount?.id === nextProps.currentAccount?.id;
  const messagesLengthSame =
    prevProps.messages?.length === nextProps.messages?.length;
  const conversationFileStatsSame =
    prevProps.conversationFileStats === nextProps.conversationFileStats;

  // 🔧 FIX: Check attachedItems changes for text snippets
  const attachedItemsSame =
    prevProps.attachedItems?.length === nextProps.attachedItems?.length;

  // 🔧 FIX: Check skill toggles so toolbar icons re-render immediately
  const useSkillSame =
    prevProps.conversationUseSkillEnabled ===
    nextProps.conversationUseSkillEnabled;
  const toolFormatSame =
    prevProps.conversationToolFormat === nextProps.conversationToolFormat &&
  prevProps.multiAgentEnabled === nextProps.multiAgentEnabled;

  // Only re-render if critical props changed
  const shouldSkip =
    messageSame &&
    isProcessingSame &&
    isStreamingSame &&
    currentModelSame &&
    currentAccountSame &&
    messagesLengthSame &&
    conversationFileStatsSame &&
    attachedItemsSame &&
    useSkillSame &&
    toolFormatSame;

  return shouldSkip;
};
