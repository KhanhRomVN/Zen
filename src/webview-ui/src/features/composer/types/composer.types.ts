import type { ToolFormat } from "@/shared/types/tool-format";
import type { AttachedItem } from "@/shared/files/file-uploader.types";

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  content: string;
  file_id?: string;
  isUploading?: boolean;
  error?: string;
}

export interface ComposerProps {
  message: string;
  setMessage: React.Dispatch<React.SetStateAction<string>>;
  isHistoryMode?: boolean;
  uploadedFiles: UploadedFile[];
  attachedItems?: any[]; // Text snippets and external files
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  handleTextareaChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  handlePaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
  handleFileSelect: (accept?: string, textOnly?: boolean) => void;
  fileInputRef?: React.RefObject<HTMLInputElement>;
  onOpenProjectStructure: () => void;
  showChangesDropdown: boolean;
  setShowChangesDropdown: (show: boolean) => void;
  messages: any[];
  handleSend: (model: any, account: any) => void;
  hasProjectContext: boolean;
  onOpenProjectContext: () => void;
  folderPath?: string | null;
  isConversationStarted?: boolean;
  currentModel: any;
  setCurrentModel: (model: any) => void;
  currentAccount: any;
  setCurrentAccount: (account: any) => void;
  isProcessing?: boolean;
  isStreaming?: boolean;
  onStopGeneration?: () => void;
  showBrowserWarning?: boolean;
  isLaunchingBrowser?: boolean;
  onLaunchBrowserSession?: () => void;
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
    responseNumber?: number;
  };
  onReviewClick?: () => void;
  responseRange?: { start: number; end: number } | null;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  autoScrollPaused?: boolean;
  scrollToBottom?: () => void;
  onSelectSkills?: (items: AttachedItem[]) => void;
  conversationUseSkillEnabled?: boolean;
  conversationToolFormat?: ToolFormat;
  onConversationUseSkillToggle?: () => void;
  onConversationToolFormatToggle?: () => void;
  workflowMode?: import("@/features/chat/agents/agent.registry").WorkflowModeId;
  onWorkflowModeChange?: (
    mode: import("@/features/chat/agents/agent.registry").WorkflowModeId,
  ) => void;
}

export interface ToggleButtonProps {
  isOn: boolean;
  onClick: () => void;
  title: string;
}
