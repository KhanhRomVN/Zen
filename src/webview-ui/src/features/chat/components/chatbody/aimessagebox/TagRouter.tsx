import React from 'react';

import { motion } from 'motion/react';
import { toolEnter } from '@/shared/motion/motion.presets';

// HOOKS
import { useProject } from '../../../../../context/ProjectContext';

// SERVICES
import { useToolGroupState } from '../../../hooks/tools/useToolGroupState';

// CONSTANTS
import {
  EXECUTION_STATUS,
} from '../../../constants/execution-status.constants';
import { isToolClickable } from '../../../tools/tool-tag.registry';

// TYPES
import { ToolAction } from '../../../processing/parsers/response/response.parser';
import { Message } from '../../../types/chat/message.types';
import { GroupType } from '../../../types/tool/renderer.types';

// UTILS
import { formatActionForDisplay } from '../../../processing/parsers/response/response.parser';

// COMPONENTS
import { ErrorRenderer } from '../../../tools/error';
import { MarkdownRenderer } from '../../../tools/markdown';
import { QuestionRenderer } from '../../../tools/question';
import { WarningRenderer } from '../../../tools/warning';
import { getToolDef, getToolRenderer } from '../../../tools';

import { CodeBlock } from '@/shared/components/CodeBlock';

import { isActionHiddenByApproval } from '../../../services/tool_action.service';

interface TagRouterProps {
  group: GroupType;
  messageId: string;
  dispatchedActionIds: Set<string>;
  rejectedActions?: Set<string>;
  onToolClick: (
    action: ToolAction,
    messageId: string,
    actionIndex: number,
  ) => void;
  executionState?: {
    total: number;
    completed: number;
    status: (typeof EXECUTION_STATUS)[keyof typeof EXECUTION_STATUS];
  };
  isActiveGroup?: boolean;
  failedActions?: Set<string>;
  isLastMessage?: boolean;
  isRestored?: boolean;
  isLastGroup?: boolean;
  toolOutputs?: Record<string, { output: string; isError: boolean; terminalId?: string }>;

  nextUserMessage?: Message;
  allMessages?: Message[];
  allActions?: ToolAction[];
  conversationId?: string;

  onBackToHome?: (summary: string) => void;
  knownFilePaths?: Map<string, string>;
  isGenerating?: boolean;
  onSelectOption?: (messageId: string, option: string) => void;
  onSendMessage?: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
  ) => void;
  isBlockedByPrecedingInteraction?: boolean;
  firstUnclickedActionIndex?: number;
}

const TagRouterInternal: React.FC<TagRouterProps> = ({
  group,
  messageId,
  dispatchedActionIds,
  rejectedActions,
  onToolClick,
  executionState,
  isActiveGroup,
  failedActions,
  isLastMessage,
  isRestored = false,
  isLastGroup = true,
  toolOutputs,
  nextUserMessage,
  allMessages,
  allActions,
  conversationId,

  onBackToHome,
  knownFilePaths,
  isGenerating,
  onSelectOption,
  onSendMessage,
  isBlockedByPrecedingInteraction = false,
  firstUnclickedActionIndex,
}) => {
  const { rootPath } = useProject();
  // Handle UI blocks (markdown, code, question, error, warning)
  if (group.type === 'markdown') {
    return <MarkdownRenderer content={group.content} knownFilePaths={knownFilePaths} />;
  }

  if (group.type === 'code') {
    return (
      <div
        style={{
          paddingTop: '4px',
          fontSize: 'var(--font-size-sm)',
          color: 'var(--primary-text)',
        }}
      >
        <CodeBlock code={group.content} language={group.language} enableWordWrap={false} />
      </div>
    );
  }

  // Hook phải được gọi trước mọi early-return
  const { fileStatsMap } = useToolGroupState({
    toolGroup: group.type === 'tools' ? group.items : [],
    messageId,
  });

  if (group.type === 'question') {
    const hasQuestions = group.questions && group.questions.length > 0;
    const isAnswered = hasQuestions
      ? (group.questions ?? []).every((q: any) => group.questionAnswers?.[q.id] !== undefined)
      : !!group.selectedOption;
    if (!isAnswered && (!isLastMessage || !!nextUserMessage)) {
      return null;
    }
    return (
      <QuestionRenderer
        questions={hasQuestions ? group.questions : undefined}
        options={!hasQuestions ? group.options : undefined}
        title={group.title}
        selectedOption={group.selectedOption}
        questionAnswers={group.questionAnswers}
        disabled={!!nextUserMessage || isGenerating}
        onAnswer={(questionId, value) => {
          if (!hasQuestions) return;
          if (onSelectOption) {
            onSelectOption(messageId, JSON.stringify({ questionId, value }));
          }
        }}
        onAllAnswered={(answers) => {
          if (!hasQuestions) return;
          if (onSelectOption) {
            onSelectOption(
              messageId,
              JSON.stringify({
                allAnswered: true,
                answers,
                questions: group.questions || [],
              }),
            );
          }
        }}
        onOptionSelect={(option: string) => {
          if (hasQuestions) return;
          if (onSelectOption) {
            onSelectOption(messageId, option);
          }
          if (onSendMessage) {
            onSendMessage(
              `[question: "${group.title || 'Question'}"] Answer: ${option}`,
              undefined,
              undefined,
              undefined,
              true,
            );
          }
        }}
      />
    );
  }

  if (group.type === 'error') {
    return (
      <ErrorRenderer
        content={group.content}
        toolName={group.toolName}
        maxHeight="300px"
      />
    );
  }

  if (group.type === 'warning') {
    return (
      <WarningRenderer
        label={group.label}
        message={group.message}
        warningColor="var(--vscode-editorWarning-foreground, #cca700)"

      />
    );
  }

  if (group.type === 'conversation_title') {
    return null; // Title handled elsewhere (header/state) — nothing to render in chat body
  }

  // Handle tools group - rest of the original logic
  if (group.type !== 'tools') {
    return null;
  }

  const toolGroup = group.items;

  if (!toolGroup || toolGroup.length === 0) return null;

  const firstAction = toolGroup[0].action;
  const toolType = firstAction.type;
  const isLastItemInList = isLastGroup;

  const toolDef = getToolDef(toolType);

  if (firstAction.isError && !toolDef?.loadRenderer) {
    // ASSUMED: tool call lỗi không có renderer riêng thì hiển thị như markdown
    return (
      <MarkdownRenderer
        content={`**${toolType}**: ${firstAction.errorMessage || 'Unknown error occurred'}`}
        knownFilePaths={knownFilePaths}
      />
    );
  }
  if (toolDef?.hidden) {
    return null;
  }

  if (toolDef?.loadRenderer) {
    const ToolRenderer = getToolRenderer(toolType);
    return (
      <>
        {toolGroup.map(({ action, index }) => {
          const actionId = `${messageId}-action-${index}`;
          const isClicked = dispatchedActionIds.has(actionId);

          if (
            toolDef.hideUntilApproved &&
            isActionHiddenByApproval(index, firstUnclickedActionIndex, isClicked)
          ) {
            return null;
          }

          return (
            <motion.div key={index} {...toolEnter(index)}>
              <ToolRenderer
                action={action}
                actionIndex={index}
                messageId={messageId}
                isActionClicked={isClicked}
                isRejected={rejectedActions?.has(actionId)}
                isActiveGroup={isActiveGroup && index === toolGroup[0].index}
                isLastMessage={isLastMessage}
                isRestored={isRestored}
                isLastItemInList={
                  isLastItemInList && index === toolGroup[toolGroup.length - 1].index
                }
                toolOutputs={toolOutputs}
                allMessages={allMessages}
                fileStatsMap={fileStatsMap}
                onToolClick={onToolClick}
                conversationId={conversationId}
                mergedItems={toolGroup.length > 1 ? toolGroup : undefined}

                nextUserMessage={nextUserMessage}
                rootPath={rootPath}
              />
            </motion.div>
          );
        })}
      </>
    );
  }

  // Fallback for non-styled tools
  return (
    <>
      {toolGroup.map(({ action, index }) => (
        <div key={index} style={{ marginBottom: '8px' }}>
          <div
            style={{
              padding: 'var(--spacing-sm) var(--spacing-md)',
              backgroundColor: 'var(--secondary-bg)',
              border: '2px solid var(--vscode-descriptionForeground, #6b7280)',
              borderRadius: 'var(--border-radius-lg)',
              cursor: isToolClickable(action.type) ? 'pointer' : 'default',
              transition: 'all 0.2s',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--spacing-sm)',
              width: 'fit-content',
            }}
            onClick={() => {
              if (isToolClickable(action.type)) onToolClick(action, messageId, index);
            }}
          >
            <span
              style={{
                fontSize: 'var(--font-size-sm)',
                color: 'var(--primary-text)',
                fontWeight: 600,
                flex: 1,
              }}
            >
              {formatActionForDisplay(action)}
            </span>
            {isToolClickable(action.type) && (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--vscode-descriptionForeground, #6b7280)"
                strokeWidth="2"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            )}
          </div>
        </div>
      ))}
    </>
  );
};

export default TagRouterInternal;
