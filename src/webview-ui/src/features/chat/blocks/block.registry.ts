import { conversationTitleTool } from "./conversation-title/conversation-title.definition";
import { markdownTool } from "./markdown/markdown.definition";
import { questionTool } from "./question/question.definition";
import { thinkingTool } from "./thinking/thinking.definition";

import { listAgentsTool } from "./list-agents/list-agents.definition";
import { createAgentTool } from "./create-agent/create-agent.definition";
import { sendMessageTool } from "./send-message/send-message.definition";
import { receiveMessageTool } from "./receive-message/receive-message.definition";
import { deleteAgentTool } from "./delete-agent/delete-agent.definition";

export const BLOCK_REGISTRY = {
  listAgents: listAgentsTool,
  createAgent: createAgentTool,
  sendMessage: sendMessageTool,
  receiveMessage: receiveMessageTool,
  deleteAgent: deleteAgentTool,
  conversationTitle: conversationTitleTool,
  markdown: markdownTool,
  question: questionTool,
  thinking: thinkingTool,
};
