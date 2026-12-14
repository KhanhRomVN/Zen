import { TOOL_REGISTRY } from '../tool.registry';
import React from 'react';

// HOOKS

// SERVICES
import { extensionService } from '@/shared/platform/extension.service';

// CONSTANTS
import {
  STREAM_BOX_HEIGHT,

  TOOL_ACTION_TYPES,
} from "@/features/chat/constants/chat.constants";
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
// TYPES

// UTILS
import { collectConvFilePaths, getNextUserMessage } from '../../utils/renderer_utils.util';

// ICONS
import { getFileIconPath } from '@/shared/files/file_icon_mapper.util';

// COMPONENTS
import { ToolRow } from '../shared/tool-row';
import ErrorBlock from '../error/ErrorBlock';
import { CodeBlock } from '@/shared/components/CodeBlock';
// FileStreamingBlock removed - no longer used (isPartial is false)
import { MergedRendererProps } from '@/features/chat/types/renderer.types';

// Helper: map file extension to language for CodeBlock header
const getLanguageFromPath = (filePath: string): string | undefined => {
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (!ext) return undefined;
  const extToLang: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    py: 'python',
    java: 'java',
    cpp: 'cpp',
    c: 'c',
    go: 'go',
    rs: 'rust',
    rb: 'ruby',
    php: 'php',
    swift: 'swift',
    kt: 'kotlin',
    html: 'html',
    css: 'css',
    scss: 'scss',
    json: 'json',
    yaml: 'yaml',
    yml: 'yml',
    xml: 'xml',
    md: 'markdown',
    sql: 'sql',
    sh: 'shell',
    bash: 'shell',
    ps1: 'powershell',
    dockerfile: 'dockerfile',
  };
  return extToLang[ext];
};

export const WriteToFileRenderer: React.FC<MergedRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isActiveGroup,
  isLastMessage,
  isLastItemInList,
  toolOutputs,
  allMessages,
  onToolClick,
  singleLineReviewActions,
  onConfirmSingleLineAction,
  onRejectSingleLineAction,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(true);

  const actionId = `${messageId}-action-${actionIndex}`;
  const rawPath = action.params.file_path || action.params.path || '';
  const displayName = rawPath ? rawPath.split('/').pop() || rawPath : '';

  const allPaths = React.useMemo(() => collectConvFilePaths(allMessages || []), [allMessages]);

  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);

  const isPartial = false;
  const isError = !!toolOutputs?.[actionId]?.isError;
  const errorMessage = isError ? toolOutputs?.[actionId]?.output || '' : '';

  const linesCount = action.params.content?.split('\n').length || 0;

  const isCompleted = Boolean(
    !isPartial && (!!isActionClicked || isError || !!toolOutputs?.[actionId] || !!nextUserMessage),
  );

  const shouldHideContent = false;

  // Check if action has validation error
  const hasValidationError = !!action.isError;

  const openWrite = () => {
    if (!rawPath) return;
    extensionService.postMessage({
      command: 'openWriteToFile',
      filePath: rawPath,
      content: action.params.content || '',
    });
  };

  const handleToolClickWithLog = React.useCallback(
    (e: React.MouseEvent, type: any) => {
      onToolClick(action, messageId, actionIndex, type);
    },
    [action, messageId, actionIndex, onToolClick, actionId, rawPath],
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        paddingBottom: '4px',
        marginBottom: isLastItemInList ? '0' : '2px',
      }}
    >
      <ToolRow
        toolIcon="write"
        fileIcon={getFileIconPath(rawPath)}
        name={getToolLabel(TOOL_REGISTRY.writeToFile.id)}
        value={displayName}
        branch
        subPath={rawPath}
        onSubPathClick={() => extensionService.postMessage({ command: 'openFile', path: rawPath })}
        subText={
          linesCount > 0 ? `+${linesCount} ${linesCount === 1 ? 'line' : 'lines'}` : undefined
        }
        tone={isError ? 'error' : isCompleted ? 'success' : 'pending'}
        tooltip={rawPath}
        onClick={openWrite}
        onValueClick={openWrite}
      />

      {!shouldHideContent &&
        singleLineReviewActions?.[actionId] &&
        (() => {
          const reviewContent = action.params.content || '';
          return (
            <div
              style={{
                marginTop: '8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <textarea
                readOnly
                value={reviewContent}
                style={{
                  width: '100%',
                  minHeight: '200px',
                  maxHeight: '400px',
                  padding: '8px 10px',
                  fontFamily: 'var(--vscode-editor-font-family, monospace)',
                  fontSize: '11px',
                  lineHeight: '1.5',
                  color: 'var(--vscode-editor-foreground)',
                  backgroundColor:
                    'var(--vscode-editor-background, var(--vscode-textCodeBlock-background))',
                  border: '1.5px dashed #e5a100',
                  borderRadius: '4px',
                  resize: 'vertical',
                  outline: 'none',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <span
                  style={{
                    fontSize: '11px',
                    color: '#e5a100',
                    fontWeight: 500,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span className="codicon codicon-warning" style={{ fontSize: '11px' }} />
                  File content collapsed into a single line ({reviewContent.length} chars)
                </span>
                <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRejectSingleLineAction?.(actionId);
                    }}
                    style={{
                      padding: '4px 12px',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderRadius: '4px',
                      border:
                        '1px solid color-mix(in srgb, var(--vscode-errorForeground, #f44336) 40%, transparent)',
                      backgroundColor:
                        'color-mix(in srgb, var(--vscode-errorForeground, #f44336) 10%, transparent)',
                      color: 'var(--vscode-errorForeground, #f44336)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <span className="codicon codicon-close" style={{ fontSize: '11px' }} />
                    Reject
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onConfirmSingleLineAction?.(actionId);
                    }}
                    style={{
                      padding: '4px 12px',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderRadius: '4px',
                      border:
                        '1px solid color-mix(in srgb, var(--vscode-gitDecoration-addedResourceForeground, #3fb950) 40%, transparent)',
                      backgroundColor:
                        'color-mix(in srgb, var(--vscode-gitDecoration-addedResourceForeground, #3fb950) 10%, transparent)',
                      color: 'var(--vscode-gitDecoration-addedResourceForeground, #3fb950)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <span className="codicon codicon-check" style={{ fontSize: '11px' }} />
                    Confirm
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Show error message when there's an error */}
      {!isPartial && (hasValidationError || isError) && (
        <ErrorBlock
          content={
            hasValidationError && action.errorMessage
              ? `Validation Error: ${action.errorMessage}`
              : isError && errorMessage
                ? errorMessage
                : 'Unknown error occurred'
          }
          compact={true}
          maxHeight="300px"
        />
      )}
    </div>
  );
};
