import { DEFAULT_TOOL_FORMAT } from '@/shared/types/tool-format';
import * as React from 'react';
import { Plus, X } from 'lucide-react';
import { extensionService } from '@/shared/platform/extension.service';
import { buildAcceptString } from '@/shared/files/file_utils.util';
import { formatTokenCount } from '@/shared/utils/tokenizer.util';
import { getFileBadgePath } from './utils/mention-editor.util';
import { createModelSelectHandler } from './utils/model-select-handler.util';
import { areComposerPropsEqual } from './utils/composer-memo.util';
import { useComposerController } from './hooks/useComposerController';
import type { ComposerController } from './hooks/useComposerController';
import type { useMentionEditor } from './hooks/useMentionEditor';
import type { ComposerProps, UploadedFile } from './types/composer.types';
import ActionDropdown from './components/ActionDropdown';
import EffortDropdown from './components/EffortDropdown';
import type { EffortLevel } from './components/EffortDropdown';
import PromptSettingsDropdown from './components/PromptSettingsDropdown';
import PromptLengthDropdown, {
  PromptLengthTriggerIcon,
  PROMPT_LENGTH_MODE_META,
} from './components/PromptLengthDropdown';
import { ThinkingButton, SearchButton, MultiAgentButton } from './components/ToggleButtons';
import { SimpleTooltip, TooltipRow, TooltipCard } from '@/shared/components/ui/Tooltip';
import { MentionPopup } from './components/MentionPopup';

import ModelAccountPickerDrawer from './components/ModelAccountPickerDrawer';
import { ModelAccountBadge } from './components/ModelAccountBadge';



export const ComposerStyles = () => (
  <style>{`
          .custom-scrollbar {
            scrollbar-width: thin;
            scrollbar-color: var(--scrollbar-thumb, rgba(255,255,255,0.2)) transparent;
          }
          .custom-scrollbar::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
            border-radius: 10px;
            margin: 4px 0;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background-color: var(--scrollbar-thumb, rgba(255,255,255,0.2));
            border-radius: 10px;
            border: 2px solid transparent;
            background-clip: padding-box;
            min-height: 40px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background-color: var(--scrollbar-thumb-hover, rgba(255,255,255,0.35));
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:active {
            background-color: var(--scrollbar-thumb-hover, rgba(255,255,255,0.4));
          }
          .custom-scrollbar::-webkit-scrollbar-corner {
            background: transparent;
          }
          .zen-message-input[data-empty="true"]::before {
            content: attr(data-placeholder);
            position: absolute;
            left: 0;
            right: 0;
            top: 0;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
            pointer-events: none;
            color: var(--vscode-input-placeholderForeground, rgba(204, 204, 204, 0.5));
          }
        `}</style>
);

type EditorProps = Pick<
  ComposerProps,
  | 'message'
  | 'isHistoryMode'
  | 'isProcessing'
  | 'handleKeyDown'
  | 'handlePaste'
  | 'handleDragOver'
  | 'handleDrop'
> & {
  editorRef: React.RefObject<HTMLDivElement>;
  mention: ReturnType<typeof useMentionEditor>;
  syncEditorToMessage: () => void;
  isConnected: boolean;
  isLoadingCache: boolean;
  isTokenLimitExceeded: boolean;
  onSendMessage: () => void;
  supportsUpload: boolean;
  placeholderText: string;
};

export const ComposerEditor = ({
  message,
  isHistoryMode,
  isProcessing,
  handleKeyDown,
  handlePaste,
  handleDragOver,
  handleDrop,
  editorRef,
  mention,
  syncEditorToMessage,
  isConnected,
  isLoadingCache,
  isTokenLimitExceeded,
  onSendMessage,
  supportsUpload,
  placeholderText,
}: EditorProps) => (
  <div
    ref={editorRef}
    contentEditable="plaintext-only"
    suppressContentEditableWarning
    role="textbox"
    aria-multiline="true"
    data-empty={message === '' ? 'true' : 'false'}
    onInput={() => {
      syncEditorToMessage();
      mention.updateFromSelection();
    }}
    onKeyUp={mention.updateFromSelection}
    onClick={(e) => {
      const badgePath = getFileBadgePath(e.target);
      if (badgePath) {
        extensionService.postMessage({
          command: 'openFile',
          path: badgePath,
        });
        return;
      }
      mention.updateFromSelection();
    }}
    onBlur={mention.closePopup}
    onKeyDown={(e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (
          !isHistoryMode &&
          isConnected &&
          !isLoadingCache &&
          !isTokenLimitExceeded
        ) {
          // ASSUMED: khi isProcessing, handleSend đưa message vào hàng đợi thay vì gửi
          onSendMessage();
        }
      } else {
        handleKeyDown(e as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
      }
    }}
    onPaste={(e) => {
      // Kiểm tra clipboard có chứa file/ảnh không (dùng items vì files=0 với screenshot)
      const hasFileInClipboard = Array.from(e.clipboardData.items).some((it) => it.kind === 'file');
      if (!supportsUpload && hasFileInClipboard) {
        e.preventDefault();
        return;
      }
      handlePaste(e as unknown as React.ClipboardEvent<HTMLTextAreaElement>);
    }}
    onDragOver={handleDragOver}
    onDrop={(e) => {
      if (!supportsUpload) {
        e.preventDefault();
        return;
      }
      handleDrop(e);
    }}
    onFocus={(e) => {
      e.target.style.border = 'none';
      e.target.style.boxShadow = 'none';
    }}
    className="zen-message-input"
    data-placeholder={placeholderText}
    style={{
      width: '100%',
      minHeight: '24px',
      maxHeight: '240px',
      border: 'none',
      outline: 'none',
      resize: 'none',
      fontFamily: 'inherit',
      fontSize: 'var(--font-size-sm)',
      backgroundColor: 'transparent',
      color: 'var(--primary-text)',
      overflowX: 'hidden',
      overflowY: 'auto',
      position: 'relative',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      opacity: 1,
      cursor: 'text',
      boxSizing: 'border-box',
    }}
  />
);

type ToolbarLeftProps = Pick<
  ComposerProps,
  | 'currentModel'
  | 'fileInputRef'
  | 'handleFileSelect'
  | 'onSelectSkills'
  | 'conversationUseSkillEnabled'
  | 'onConversationUseSkillToggle'
  | 'attachedItems'
  | 'isConversationStarted'
  | 'conversationToolFormat'
  | 'onConversationToolFormatToggle'
  | 'multiAgentEnabled'
  | 'onMultiAgentToggle'
> & {
  currentModelConfig: any;
  supportsUpload: boolean;
  supportsImageGenerator: boolean;
  supportsVideoGenerator: boolean;
  supportsDeepResearch: boolean;
  showThinkingButton: boolean;
  isThinking: boolean;
  toggleThinking: () => void;
  showSearchButton: boolean;
  isSearch: boolean;
  toggleSearch: () => void;
  effortInfo: any;
  handleEffortChange: (level: EffortLevel) => void;

  promptLengthMode: any;
  systemPromptMode: any;
  setSystemPromptMode: (mode: any) => void;
  setPromptLengthMode: (mode: any) => void;
};

export const ComposerToolbarLeft = ({
  currentModel,
  fileInputRef,
  handleFileSelect,
  onSelectSkills,
  conversationUseSkillEnabled,
  onConversationUseSkillToggle,
  attachedItems,
  isConversationStarted,
  conversationToolFormat,
  onConversationToolFormatToggle,
  multiAgentEnabled,
  onMultiAgentToggle,
  currentModelConfig,
  supportsUpload,
  supportsImageGenerator,
  supportsVideoGenerator,
  supportsDeepResearch,
  showThinkingButton,
  isThinking,
  toggleThinking,
  showSearchButton,
  isSearch,
  toggleSearch,
  effortInfo,
  handleEffortChange,
  promptLengthMode,
  systemPromptMode,
  setSystemPromptMode,
  setPromptLengthMode,
}: ToolbarLeftProps) => {
  const [isPlusHovered, setIsPlusHovered] = React.useState(false);
  const [isPromptLengthHovered, setIsPromptLengthHovered] = React.useState(false);
  return (
    <div
      style={{
        display: 'flex',
        gap: 'var(--spacing-xs)',
        alignItems: 'center',
      }}
    >
      <ActionDropdown
        onSelectAttach={() => {
          const acceptStr = buildAcceptString(currentModelConfig ?? currentModel);
          if (fileInputRef?.current) {
            fileInputRef.current.accept = acceptStr;
            (fileInputRef.current as any).dataset.textOnly = String(!supportsUpload);
            fileInputRef.current.click();
          } else {
            handleFileSelect(acceptStr, !supportsUpload);
          }
        }}
        onSelectImageGenerator={() => {}}
        onSelectVideoGenerator={() => {}}
        onSelectDeepResearch={() => {}}
        showImageGenerator={supportsImageGenerator}
        showVideoGenerator={supportsVideoGenerator}
        showDeepResearch={supportsDeepResearch}
        currentModel={currentModel}
        currentModelConfig={currentModelConfig}
        onSelectSkills={
          onSelectSkills &&
          ((items) => {
            onSelectSkills(items);
            if (items.length > 0 && !conversationUseSkillEnabled) {
              onConversationUseSkillToggle?.();
            }
          })
        }
        selectedSkillSlugs={(attachedItems ?? [])
          .filter((i: any) => i.type === 'skill')
          .map((i: any) => i.skillSlug as string)}
        triggerButton={
          <div
            onMouseEnter={() => setIsPlusHovered(true)}
            onMouseLeave={() => setIsPlusHovered(false)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '22px',
              width: '22px',
              boxSizing: 'border-box',
              borderRadius: '4px',
              cursor: 'pointer',
              transition: 'all 0.2s ease-in-out',
              border: '1px solid rgba(128, 128, 128, 0.2)',
              background: isPlusHovered ? 'rgba(128, 128, 128, 0.2)' : 'rgba(128, 128, 128, 0.12)',
              color: 'var(--vscode-foreground)',
              opacity: isPlusHovered ? 0.9 : 0.7,
            }}
            title={supportsUpload ? 'Attach files' : 'Attach text files only'}
          >
            <Plus />
          </div>
        }
      />

      {showThinkingButton && (
        <ThinkingButton
          isOn={isThinking}
          onClick={toggleThinking}
          title="Toggle AI Thinking Process"
        />
      )}

      {/* Search Toggle */}
      {showSearchButton && (
        <SearchButton isOn={isSearch} onClick={toggleSearch} title="Toggle Web Search Grounding" />
      )}

      <div
        style={{
          width: '1px',
          height: '16px',
          background: 'var(--border-color)',
          margin: '0 2px',
          flexShrink: 0,
        }}
      />
      {!isConversationStarted && effortInfo && effortInfo.options.length > 1 && (
        <EffortDropdown
          effort={effortInfo.effort}
          options={effortInfo.options}
          onChange={handleEffortChange}
        />
      )}
      {!isConversationStarted && onMultiAgentToggle && (
        <MultiAgentButton
          isOn={!!multiAgentEnabled}
          onClick={onMultiAgentToggle}
          title="Toggle Multi-agent (Zen acts as Orchestrator)"
        />
      )}
      {/* Prompt Settings (Style · Skill) — Home only, ẩn khi promptLength=none */}
      {!isConversationStarted && promptLengthMode !== 'none' && (
        <PromptSettingsDropdown
          systemPromptMode={systemPromptMode}
          onSelectSystemPromptMode={(mode) => {
            setSystemPromptMode(mode);
          }}

          toolFormat={conversationToolFormat ?? DEFAULT_TOOL_FORMAT}
          onToolFormatToggle={() => {
            onConversationToolFormatToggle?.();
          }}
        />
      )}

      {!isConversationStarted && promptLengthMode === 'none' && (
        <PromptSettingsDropdown
          formatOnly
          systemPromptMode={systemPromptMode}
          onSelectSystemPromptMode={() => {}}
          toolFormat={conversationToolFormat ?? DEFAULT_TOOL_FORMAT}
          onToolFormatToggle={() => {
            onConversationToolFormatToggle?.();
          }}
        />
      )}

      {/* Prompt Length Selector - Home only */}
      {!isConversationStarted && (
        <PromptLengthDropdown
          currentMode={promptLengthMode}
          onSelect={(mode) => {
            setPromptLengthMode(mode);
          }}
          triggerButton={(() => {
            const meta =
              PROMPT_LENGTH_MODE_META.find((m) => m.key === promptLengthMode) ??
              PROMPT_LENGTH_MODE_META[3];
            return (
              <SimpleTooltip
                content={
                  <TooltipCard>
                    <TooltipRow label="Prompt Length" value={meta.label} color={meta.color} />
                  </TooltipCard>
                }
              >
                <button
                  onMouseEnter={() => setIsPromptLengthHovered(true)}
                  onMouseLeave={() => setIsPromptLengthHovered(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '24px',
                    width: '24px',
                    boxSizing: 'border-box',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease-in-out',
                    border: '1px solid transparent',
                    background: isPromptLengthHovered ? 'rgba(128, 128, 128, 0.16)' : 'transparent',
                    color: meta.color,
                    opacity: 1,
                    padding: 0,
                  }}
                >
                  <PromptLengthTriggerIcon mode={promptLengthMode} />
                </button>
              </SimpleTooltip>
            );
          })()}
        />
      )}

      {/* Skill toggle đã được chuyển vào ActionDropdown */}
    </div>
  );
};

type ToolbarRightProps = Pick<
  ComposerProps,
  | 'isHistoryMode'
  | 'isStreaming'
  | 'isProcessing'
  | 'message'
  | 'uploadedFiles'
  | 'onStopGeneration'
  | 'currentModel'
> & {
  isConnected: boolean;
  isLoadingCache: boolean;
  isTokenLimitExceeded: boolean;
  onSendMessage: () => void;
  messageTokenCount: number;
  maxInputTokens: number | null;
};

export const ComposerToolbarRight = ({
  isHistoryMode,
  isStreaming,
  isProcessing,
  message,
  uploadedFiles,
  onStopGeneration,
  currentModel,
  isConnected,
  isLoadingCache,
  isTokenLimitExceeded,
  onSendMessage,
  messageTokenCount,
  maxInputTokens,
}: ToolbarRightProps) => (
  <div
    style={{
      display: 'flex',
      gap: 'var(--spacing-xs)',
      alignItems: 'center',
    }}
  >
    {/* Token Count Badge / Stop Button */}
    {isConnected && (
      <div
        style={{
          cursor:
            isHistoryMode || isLoadingCache
              ? 'not-allowed'
              : isStreaming || isProcessing
                ? 'pointer'
                : isTokenLimitExceeded
                  ? 'not-allowed'
                  : message.trim() || uploadedFiles.length > 0
                    ? 'pointer'
                    : 'default',
          padding: isStreaming || isProcessing ? 'var(--spacing-xs)' : '4px 8px',
          borderRadius: 'var(--border-radius)',
          transition: 'all 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color:
            isHistoryMode || isLoadingCache
              ? 'var(--secondary-text)'
              : isStreaming || isProcessing
                ? 'var(--vscode-errorForeground, #f44336)'
                : isTokenLimitExceeded
                  ? 'var(--vscode-errorForeground, #f44336)'
                  : 'var(--vscode-descriptionForeground, #888)',
          pointerEvents:
            isHistoryMode ||
            isLoadingCache ||
            (isTokenLimitExceeded && !isStreaming && !isProcessing)
              ? 'none'
              : 'auto',
          // Soft-style background for token badge
          backgroundColor:
            isStreaming || isProcessing
              ? 'transparent'
              : isTokenLimitExceeded
                ? 'color-mix(in srgb, var(--vscode-errorForeground, #f44336) 12%, transparent)'
                : 'color-mix(in srgb, var(--vscode-descriptionForeground, #888) 8%, transparent)',
          fontSize: '11px',
          fontWeight: 600,
          letterSpacing: '0.3px',
          whiteSpace: 'nowrap',
        }}
        onClick={() => {
          if ((isStreaming || isProcessing) && onStopGeneration) {
            // Stop generation
            onStopGeneration();
            return;
          }

          if (isTokenLimitExceeded) {
            // Don't send when limit exceeded
            return;
          }

          if (!currentModel) {
            console.warn('[Zen] Composer send: no model selected, aborting');
            return;
          }
          onSendMessage();
        }}
        onMouseEnter={(e) => {
          if (isStreaming || isProcessing) {
            e.currentTarget.style.backgroundColor = 'var(--hover-bg)';
          } else if (isTokenLimitExceeded) {
            e.currentTarget.style.backgroundColor =
              'color-mix(in srgb, var(--vscode-errorForeground, #f44336) 18%, transparent)';
          } else if (message.trim() || uploadedFiles.length > 0) {
            e.currentTarget.style.backgroundColor = 'var(--hover-bg)';
          }
        }}
        onMouseLeave={(e) => {
          if (isStreaming || isProcessing) {
            e.currentTarget.style.backgroundColor = 'transparent';
          } else if (isTokenLimitExceeded) {
            e.currentTarget.style.backgroundColor =
              'color-mix(in srgb, var(--vscode-errorForeground, #f44336) 12%, transparent)';
          } else {
            e.currentTarget.style.backgroundColor =
              'color-mix(in srgb, var(--vscode-descriptionForeground, #888) 8%, transparent)';
          }
        }}
        title={
          isStreaming || isProcessing
            ? 'Stop Generation'
            : isTokenLimitExceeded
              ? `Token limit exceeded (${messageTokenCount.toLocaleString()}/${maxInputTokens?.toLocaleString()})`
              : maxInputTokens
                ? `${messageTokenCount.toLocaleString()}/${maxInputTokens.toLocaleString()} tokens`
                : `${messageTokenCount.toLocaleString()} tokens`
        }
      >
        {isStreaming || isProcessing ? (
          <X size={16} strokeWidth={2.5} />
        ) : (
          <span style={{ lineHeight: 1 }}>
            {(() => {
              return maxInputTokens
                ? `${formatTokenCount(messageTokenCount)}/${formatTokenCount(maxInputTokens)}`
                : messageTokenCount > 0
                  ? `${formatTokenCount(messageTokenCount)}`
                  : '0';
            })()}
          </span>
        )}
      </div>
    )}
  </div>
);

type ViewProps = ComposerProps & ComposerController;

export const ComposerView = ({
  mention,
  editorRef,
  syncEditorToMessage,
  onSendMessage,
  isConnected,
  isElaraMismatch,
  apiUrl,
  systemPromptMode,
  setSystemPromptMode,
  promptLengthMode,
  setPromptLengthMode,
  showModelDrawer,
  setShowModelDrawer,
  providers,
  isLoadingProviders,
  refreshProviders,
  providersScope,
  isThinking,
  toggleThinking,
  isSearch,
  toggleSearch,
  isLoadingCache,
  currentModelConfig,
  supportsUpload,
  supportsImageGenerator,
  supportsVideoGenerator,
  supportsDeepResearch,
  showThinkingButton,
  showSearchButton,
  displayModel,
  displayAccount,
  effortInfo,
  handleEffortChange,
  placeholderText,
  messageTokenCount,
  maxInputTokens,
  isTokenLimitExceeded,
  message,
  isHistoryMode,
  uploadedFiles,
  attachedItems,
  textareaRef,
  handleKeyDown,
  handlePaste,
  handleDragOver,
  handleDrop,
  handleFileSelect,
  fileInputRef,
  messages,
  isConversationStarted,
  currentModel,
  setCurrentModel,
  currentAccount,
  setCurrentAccount,
  isProcessing,
  isStreaming,
  onStopGeneration,
  showBrowserWarning,
  isLaunchingBrowser,
  mcpSession,
  onLaunchBrowserSession,
  onSelectSkills,
  conversationUseSkillEnabled,
  conversationToolFormat,
  onConversationUseSkillToggle,
  onConversationToolFormatToggle,
  multiAgentEnabled,
  onMultiAgentToggle,
}: ViewProps) => {
  // Debug log - có thể xóa sau khi fix
  const isMcpModel =
    (providers as any[] | undefined)?.find(
      (p: any) =>
        String(p?.provider_id).toLowerCase() === String(currentModel?.providerId).toLowerCase(),
    )?.connection_type === 'mcp';
  return (
    <div
      style={{
        padding: 'var(--spacing-md) 0',
        backgroundColor: 'var(--secondary-bg)',
        position: 'relative',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          marginTop:
            !isConversationStarted || (isConnected && isElaraMismatch) || isConversationStarted
              ? '24px'
              : '0px', // Space for badges/DiffSummaryBar sticking up
        }}
      >
        {/* ─── Wrapper có border: chỉ bao quanh textarea + toolbar ─── */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            borderRadius: 'var(--border-radius)',
            border: !isConnected
              ? '1px dashed var(--vscode-errorForeground, #f44336)'
              : isTokenLimitExceeded
                ? '2px dashed var(--vscode-errorForeground, #f44336)'
                : '1px solid var(--vscode-widget-border, rgba(255,255,255,0.08))',
            transition: 'border 0.3s ease',
          }}
        >
          {mention.isOpen && (
            <MentionPopup
              items={mention.items}
              query={mention.query ?? ''}
              onSelect={mention.selectItem}
            />
          )}
          {!isConversationStarted && !mention.isOpen && (
            <ModelAccountBadge
              displayModel={displayModel}
              displayAccount={displayAccount}
              providers={providers}
              isConnected={isConnected}
              isTokenLimitExceeded={isTokenLimitExceeded}
              onToggle={() => setShowModelDrawer((v) => !v)}
            />
          )}

          {showModelDrawer && (
            <ModelAccountPickerDrawer
              isOpen={showModelDrawer}
              onClose={() => setShowModelDrawer(false)}
              providers={providers}
              isLoadingProviders={isLoadingProviders}
              apiUrl={apiUrl}
              onRefresh={refreshProviders}
              cacheScope={providersScope}
              currentProviderId={currentModel?.providerId}
              currentModelId={currentModel?.id}
              currentAccountId={currentAccount?.id}
              currentEffort={effortInfo?.effort}
              onSelect={createModelSelectHandler({
                providers,
                setShowModelDrawer,
                setCurrentModel,
                setCurrentAccount,
              })}
            />
          )}

          <div
            style={{
              position: 'relative',
              backgroundColor: 'var(--input-bg)',
              borderTopLeftRadius: 'var(--border-radius)',
              borderTopRightRadius: 'var(--border-radius)',
              padding: '12px',
            }}
          >
            <ComposerStyles />

            <textarea
              ref={textareaRef}
              value={message}
              readOnly
              tabIndex={-1}
              aria-hidden="true"
              style={{ display: 'none' }}
            />
            <ComposerEditor
              message={message}
              isHistoryMode={isHistoryMode}
              isProcessing={isProcessing}
              handleKeyDown={handleKeyDown}
              handlePaste={handlePaste}
              handleDragOver={handleDragOver}
              handleDrop={handleDrop}
              editorRef={editorRef}
              mention={mention}
              syncEditorToMessage={syncEditorToMessage}
              isConnected={isConnected}
              isLoadingCache={isLoadingCache}
              isTokenLimitExceeded={isTokenLimitExceeded}
              onSendMessage={onSendMessage}
              supportsUpload={supportsUpload}
              placeholderText={placeholderText}
            />
          </div>

          {/* Bottom Part: Toolbar */}
          <div
            style={{
              backgroundColor: 'var(--input-bg)',
              borderBottomLeftRadius: 'var(--border-radius)',
              borderBottomRightRadius: 'var(--border-radius)',
              padding: '8px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              pointerEvents: !isConnected ? 'none' : undefined,
            }}
          >
            <ComposerToolbarLeft
              currentModel={currentModel}
              fileInputRef={fileInputRef}
              handleFileSelect={handleFileSelect}
              onSelectSkills={onSelectSkills}
              conversationUseSkillEnabled={conversationUseSkillEnabled}
              onConversationUseSkillToggle={onConversationUseSkillToggle}
              attachedItems={attachedItems}
              isConversationStarted={isConversationStarted}
              conversationToolFormat={conversationToolFormat}
              onConversationToolFormatToggle={onConversationToolFormatToggle}
              multiAgentEnabled={multiAgentEnabled}
              onMultiAgentToggle={onMultiAgentToggle}
              currentModelConfig={currentModelConfig}
              supportsUpload={supportsUpload}
              supportsImageGenerator={supportsImageGenerator}
              supportsVideoGenerator={supportsVideoGenerator}
              supportsDeepResearch={supportsDeepResearch}
              showThinkingButton={showThinkingButton}
              isThinking={isThinking}
              toggleThinking={toggleThinking}
              showSearchButton={showSearchButton}
              isSearch={isSearch}
              toggleSearch={toggleSearch}
              effortInfo={effortInfo}
              handleEffortChange={handleEffortChange}
              promptLengthMode={promptLengthMode}
              systemPromptMode={systemPromptMode}
              setSystemPromptMode={setSystemPromptMode}
              setPromptLengthMode={setPromptLengthMode}
            />

            <ComposerToolbarRight
              isHistoryMode={isHistoryMode}
              isStreaming={isStreaming}
              isProcessing={isProcessing}
              message={message}
              uploadedFiles={uploadedFiles}
              onStopGeneration={onStopGeneration}
              currentModel={currentModel}
              isConnected={isConnected}
              isLoadingCache={isLoadingCache}
              isTokenLimitExceeded={isTokenLimitExceeded}
              onSendMessage={onSendMessage}
              messageTokenCount={messageTokenCount}
              maxInputTokens={maxInputTokens}
            />
          </div>
        </div>
        {/* end bordered wrapper (textarea + toolbar) */}
      </div>
    </div>
  );
};

export type { UploadedFile };

const Composer: React.FC<ComposerProps> = React.memo((props) => {
  const controller = useComposerController(props);
  return <ComposerView {...props} {...controller} />;
});

export default React.memo(Composer, areComposerPropsEqual);
