import React from 'react';
import { createPortal } from 'react-dom';

import { Braces, Download, Loader2, RotateCw, Undo2, Upload, X } from 'lucide-react';
import { extensionService } from '@/shared/platform/extension.service';
import { getFileMutationToolNames } from '@/features/chat/tools/tool.registry';
import { Message } from '@/features/chat/types/message.types';

import CodeBlock from '@/shared/components/CodeBlock';
import RevertConfirmDrawer from '../../revert/RevertConfirmDrawer';

export const formatTokenCount = (num: number): string => {
  if (num < 1000) return num.toString();
  if (num < 1_000_000) {
    const k = num / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
  }
  const m = num / 1_000_000;
  return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
};

type ParseDebugInfo = NonNullable<Message['parseDebugInfo']>;

const buildParseDebugLog = (info: ParseDebugInfo): string => {
  const lines: string[] = [];
  lines.push('='.repeat(60));
  lines.push('RESPONSE PARSE DEBUG LOG');
  lines.push('='.repeat(60));
  lines.push('');
  lines.push('📊 SUMMARY');
  lines.push('-'.repeat(60));
  lines.push(`Total Tool Actions: ${info.totalActions}`);
  lines.push(`Successful: ${info.successfulActions}`);
  lines.push(`Failed: ${info.failedActions}`);

  if (info.contentBlocks && info.contentBlocks.length > 0) {
    lines.push('');
    lines.push(`Total Content Blocks: ${info.contentBlocks.length}`);
    if (info.contentBlockStats) {
      lines.push('Block Types:');
      Object.entries(info.contentBlockStats).forEach(([type, count]) => {
        lines.push(`  - ${type}: ${count}`);
      });
    }
  }
  lines.push('');

  if (info.parseError) {
    lines.push('❌ PARSE ERROR');
    lines.push('-'.repeat(60));
    lines.push(`Message: ${info.parseError.message}`);
    lines.push('');
    lines.push('Raw Content (first 500 chars):');
    lines.push(info.parseError.rawContent);
    lines.push('');
  }

  if (info.contentBlocks && info.contentBlocks.length > 0) {
    lines.push('📄 CONTENT BLOCKS');
    lines.push('-'.repeat(60));
    info.contentBlocks.forEach((block) => {
      const typeIcon =
        block.type === 'thinking'
          ? '💭'
          : block.type === 'markdown'
            ? '📝'
            : block.type === 'code'
              ? '💻'
              : block.type === 'tool'
                ? '🔧'
                : block.type === 'question'
                  ? '❓'
                  : '📦';
      lines.push('');
      lines.push(`[${block.index + 1}] ${typeIcon} ${block.type.toUpperCase()}`);
      lines.push(`    Content Length: ${block.contentLength} chars`);
      if (block.language) lines.push(`    Language: ${block.language}`);
      if (block.actionIndex !== undefined) {
        lines.push(`    Linked to Action: #${block.actionIndex + 1}`);
      }
    });
    lines.push('');
  }

  if (info.actions.length > 0) {
    lines.push('🔧 TOOL ACTION DETAILS');
    lines.push('-'.repeat(60));
    info.actions.forEach((action, idx) => {
      const statusIcon = action.status === 'success' ? '✅' : '❌';
      lines.push('');
      lines.push(`[${idx + 1}] ${statusIcon} ${action.type.toUpperCase()}`);
      lines.push(`    Status: ${action.status}`);
      if (action.errorMessage) lines.push(`    Error: ${action.errorMessage}`);
      if (action.errorCode) lines.push(`    Error Code: ${action.errorCode}`);

      if (action.extractedParams && action.extractedParams.length > 0) {
        lines.push('    Parameters:');
        action.extractedParams.forEach((param) => {
          const paramIcon = param.found ? '✓' : '✗';
          const lengthInfo = param.length !== undefined ? ` (${param.length} chars)` : '';
          lines.push(`      ${paramIcon} ${param.name}${lengthInfo}`);
        });
      }

      const paramEntries = Object.entries(action.params);
      if (paramEntries.length > 0) {
        lines.push('    Values:');
        paramEntries.forEach(([key, value]) => {
          if (value === null || value === undefined || value === '') {
            lines.push(`      ${key}: <empty>`);
          } else if (typeof value === 'string') {
            const preview =
              value.length > 100
                ? `${value.substring(0, 100)}... (${value.length} chars total)`
                : value;
            lines.push(`      ${key}: ${preview}`);
          } else {
            lines.push(`      ${key}: ${JSON.stringify(value)}`);
          }
        });
      }
    });
  }

  lines.push('');
  lines.push('='.repeat(60));
  lines.push(`Generated at: ${new Date().toISOString()}`);
  lines.push('='.repeat(60));
  return lines.join('\n');
};

// ── Icon Button ──
const IconBtn: React.FC<{
  title: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ title, onClick, disabled = false, children }) => {
  const [hov, setHov] = React.useState(false);
  return (
    <button
      className="zen-hover-label"
      data-label={title.split(' ')[0]}
      aria-label={title}
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        minWidth: '22px',
        height: '22px',
        padding: '0 4px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        border: 'none',
        borderRadius: '4px',
        color: 'var(--secondary-text)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : hov ? 1 : 0.7,
        transition: 'opacity 0.15s ease',
      }}
    >
      {children}
    </button>
  );
};

// ── Raw Drawer ──
type RawTab = 'request' | 'response' | 'debug';

const RawDrawer: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  responseNumber: number;
  message: Message;
  previousUserMessage: Message | null;
}> = ({ isOpen, onClose, responseNumber, message, previousUserMessage }) => {
  const [tab, setTab] = React.useState<RawTab>('request');
  React.useEffect(() => {
    if (isOpen) setTab('request');
  }, [isOpen]);

  if (!isOpen) return null;

  // ASSUMED: giữ Parse Debug Log cũ thành tab thứ 3, chỉ hiện khi có parseDebugInfo
  const tabs: { key: RawTab; label: string }[] = [
    { key: 'request', label: 'Request' },
    { key: 'response', label: 'Response' },
    ...(message.parseDebugInfo ? [{ key: 'debug' as RawTab, label: 'Debug' }] : []),
  ];

  const content =
    tab === 'request'
      ? previousUserMessage?.rawRequest
      : tab === 'response'
        ? message.rawResponse
        : message.parseDebugInfo
          ? buildParseDebugLog(message.parseDebugInfo)
          : undefined;

  return createPortal(
    <>
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0,0,0,0.55)',
          backdropFilter: 'blur(3px)',
          zIndex: 9998,
          animation: 'mbFadeIn 0.18s ease',
        }}
      />
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: '60%',
          backgroundColor: 'var(--tertiary-bg, var(--vscode-editorWidget-background, #15171D))',
          borderTop: '1px solid var(--border-color, var(--vscode-widget-border))',
          boxShadow: '0 -8px 32px rgba(0,0,0,0.28)',
          zIndex: 9999,
          animation: 'mbSlideUp 0.22s ease',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            padding: '12px 16px',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--primary-text)',
            }}
          >
            Message {responseNumber}
          </span>
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                background:
                  tab === t.key
                    ? 'color-mix(in srgb, var(--vscode-foreground) 16%, transparent)'
                    : 'color-mix(in srgb, var(--vscode-foreground) 6%, transparent)',
                border: 'none',
                borderRadius: '4px',
                padding: '3px 10px',
                cursor: 'pointer',
                fontSize: '12px',
                transition: 'background 0.15s ease',
                color: tab === t.key ? 'var(--primary-text)' : 'var(--secondary-text)',
              }}
            >
              {t.label}
            </button>
          ))}
          <div style={{ flex: 1 }} />
          <IconBtn title="Close" onClick={onClose}>
            <X size={14} />
          </IconBtn>
        </div>
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '0 16px 16px',
          }}
        >
          {content ? (
            <CodeBlock
              code={content}
              language={tab === 'debug' ? 'log' : 'text'}
              maxHeight="none"
            />
          ) : (
            <div
              style={{
                fontSize: '11px',
                fontStyle: 'italic',
                color: 'var(--secondary-text)',
                padding: '8px 0',
              }}
            >
              Raw data not available for this message (may have been loaded from history before this
              feature was added).
            </div>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
};

// ── Message Bar ──
interface MessageBarProps {
  responseNumber: number;
  message: Message;
  previousUserMessage: Message | null;
  onRetryRequest?: () => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  isStreaming?: boolean;
  conversationId?: string;
  /** Whether the current provider supports regenerate/revert mechanism */
  canRegenerate?: boolean;
  /** Ghi đè nhãn và token khi bar đại diện cho nhiều response (ToolSection) */
  range?: { label: string; reqTokens: number; resTokens: number };
}

export const MessageBar: React.FC<MessageBarProps> = ({
  range,
  responseNumber,
  message,
  previousUserMessage,
  onRetryRequest,
  onRevertConversation,
  isStreaming = false,
  conversationId,
  canRegenerate = true,
}) => {
  const [rawOpen, setRawOpen] = React.useState(false);
  const [showRevertModal, setShowRevertModal] = React.useState(false);
  const [checkingRevert, setCheckingRevert] = React.useState(false);

  const resTokens = message.usage?.completion_tokens ?? message.token_usage ?? 0;

  React.useEffect(() => {
    if (isStreaming || message.role !== 'assistant' || resTokens !== 0) return;
  }, [isStreaming, message.id, resTokens]);

  const reqTokens =
    previousUserMessage?.token_usage ?? previousUserMessage?.usage?.prompt_tokens ?? 0;

  const handleRevertClick = () => {
    const targetId = previousUserMessage?.id ?? message.id;
    if (!targetId) {
      setShowRevertModal(true);
      return;
    }

    setCheckingRevert(true);

    const handler = (event: MessageEvent) => {
      const data = event.data;
      if (data?.command === 'revertPreviewResult' && data?.messageId === targetId) {
        extensionService.removeMessageListener(handler);
        clearTimeout(timeoutId);
        setCheckingRevert(false);
        const hasFiles = Array.isArray(data.files) && data.files.length > 0;
        if (hasFiles) {
          setShowRevertModal(true);
        } else if (onRevertConversation) {
          const targetTimestamp = previousUserMessage?.timestamp ?? message.timestamp;
          onRevertConversation(targetId, targetTimestamp);
        }
      }
    };

    extensionService.addMessageListener(handler);
    extensionService.postMessage({
      command: 'getRevertPreview',
      conversationId,
      messageId: targetId,
      fileMutationTools: getFileMutationToolNames(),
    });

    const timeoutId = setTimeout(() => {
      extensionService.removeMessageListener(handler);
      setCheckingRevert(false);
      setShowRevertModal(true);
    }, 3000);
  };

  const handleConfirmRevert = () => {
    if (!onRevertConversation) return;
    const targetId = previousUserMessage?.id ?? message.id;
    const targetTimestamp = previousUserMessage?.timestamp ?? message.timestamp;
    onRevertConversation(targetId, targetTimestamp);
  };

  const stat: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '6px 0',
          fontSize: '11px',
          fontFamily: 'var(--vscode-editor-font-family, monospace)',
          color: 'var(--secondary-text)',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span>{range?.label ?? `[${responseNumber}]`}</span>
          <span style={stat} title="Request tokens">
            <Upload size={13} />
            {formatTokenCount(range?.reqTokens ?? reqTokens)}
          </span>
          <span style={stat} title="Response tokens">
            <Download size={13} />
            {formatTokenCount(range?.resTokens ?? resTokens)}
          </span>
        </div>

        <span
          aria-hidden
          style={{
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            opacity: 0.4,
          }}
        >
          {'-'.repeat(500)}
        </span>

        {!range && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            <IconBtn title="Raw" onClick={() => setRawOpen(true)}>
              <Braces size={14} />
            </IconBtn>
            {onRevertConversation && canRegenerate && (
              <IconBtn
                title="Revert conversation to this point"
                onClick={handleRevertClick}
                disabled={checkingRevert}
              >
                {checkingRevert ? (
                  <Loader2 size={14} style={{ animation: 'mbSpin 0.7s linear infinite' }} />
                ) : (
                  <Undo2 size={14} />
                )}
              </IconBtn>
            )}
            {onRetryRequest && canRegenerate && (
              <IconBtn title="Retry" onClick={onRetryRequest} disabled={isStreaming}>
                <RotateCw size={14} />
              </IconBtn>
            )}
          </div>
        )}
      </div>

      <RawDrawer
        isOpen={rawOpen}
        onClose={() => setRawOpen(false)}
        responseNumber={responseNumber}
        message={message}
        previousUserMessage={previousUserMessage}
      />

      <RevertConfirmDrawer
        isOpen={showRevertModal}
        onClose={() => setShowRevertModal(false)}
        onConfirm={handleConfirmRevert}
        title="Revert conversation to this point?"
        description="This will remove all messages after this response and revert any file changes from those messages."
        messageId={previousUserMessage?.id ?? message.id}
        conversationId={conversationId}
      />
      <style>{`
        @keyframes mbSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes mbSlideUp { from { transform: translateY(100%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes mbFadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  );
};

export default MessageBar;
