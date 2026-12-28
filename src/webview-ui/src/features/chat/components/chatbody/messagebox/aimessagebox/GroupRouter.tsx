import React from "react";

import { motion } from "motion/react";
import { toolEnter } from "@/shared/motion/motion.presets";

// HOOKS
import { useProject } from "../../../../../../context/ProjectContext";

// SERVICES
import { useToolGroupState } from "../../../../hooks/tools/useToolGroupState";


// TYPES
import { ToolAction } from "../../../../types/chat/response.types";
import { Message } from "../../../../types/chat/message.types";
import { GroupType } from "../../../../types/tool/renderer.types";

// COMPONENTS
import { ErrorRenderer } from "../../../../blocks/error/error.renderer";
import { getToolDef, getToolRenderer, isContentTool } from "../../../../services/tool_loader.service";



interface GroupRouterProps {
  group: GroupType;
  messageId: string;
  dispatchedActionIds: Set<string>;
  rejectedActions?: Set<string>;
  onToolClick: (
    action: ToolAction,
    messageId: string,
    actionIndex: number,
  ) => void;
  isActiveGroup?: boolean;
  isLastMessage?: boolean;
  isRestored?: boolean;
  isLastGroup?: boolean;
  toolOutputs?: Record<
    string,
    { output: string; isError: boolean; terminalId?: string }
  >;

  nextUserMessage?: Message;
  allMessages?: Message[];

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

  firstUnclickedActionIndex?: number;
}

const GroupRouter: React.FC<GroupRouterProps> = ({
  group,
  messageId,
  dispatchedActionIds,
  rejectedActions,
  onToolClick,
  isActiveGroup,
  isLastMessage,
  isRestored = false,
  isLastGroup = true,
  toolOutputs,
  nextUserMessage,
  allMessages,
  conversationId,
  knownFilePaths,
  isGenerating,
  onSelectOption,
  onSendMessage,
  firstUnclickedActionIndex,
}) => {
  const { rootPath } = useProject();
  // Hook phải được gọi trước mọi early-return
  const { fileStatsMap } = useToolGroupState({
    toolGroup: group.type === "tools" ? group.items : [],
    messageId,
  });

  if (isContentTool(group.type) && getToolDef(group.type)?.loadRenderer) {
    const ContentRenderer = getToolRenderer(group.type);
    return (
      <ContentRenderer
        group={group}
        messageId={messageId}
        knownFilePaths={knownFilePaths}
        isLastMessage={isLastMessage}
        isGenerating={isGenerating}
        nextUserMessage={nextUserMessage}
        onSelectOption={onSelectOption}
        onSendMessage={onSendMessage}
      />
    );
  }

  if (group.type === "error") {
    return (
      <ErrorRenderer
        content={group.content}
        toolName={group.toolName}
        maxHeight="300px"
      />
    );
  }

  // Handle tools group - rest of the original logic
  if (group.type !== "tools") {
    return null;
  }

  const toolGroup = group.items;

  if (!toolGroup || toolGroup.length === 0) return null;

  const firstAction = toolGroup[0].action;
  const toolType = firstAction.type;
  const isLastItemInList = isLastGroup;

  const toolDef = getToolDef(toolType);

  if (firstAction.isError && !toolDef?.loadRenderer) {
    return (
      <ErrorRenderer
        content={firstAction.errorMessage || "Unknown error occurred"}
        toolName={toolType}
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
            firstUnclickedActionIndex !== undefined &&
            index > firstUnclickedActionIndex &&
            !isClicked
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
                  isLastItemInList &&
                  index === toolGroup[toolGroup.length - 1].index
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

  return (
    <ErrorRenderer
      content={`No renderer for tool "${toolType}"`}
      toolName={toolType}
    />
  );
};

export default GroupRouter;
