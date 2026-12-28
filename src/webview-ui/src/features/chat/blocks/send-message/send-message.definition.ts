import { Mail } from 'lucide-react';
import { TOOL_TIMEOUT, type ToolDefinition } from '../../types/tool/tool-definition';
import { parseSendMessage } from './send-message.parser';

export const sendMessageTool = {
  id: 'send_message' as const,
  icon: { Icon: Mail, color: '#9cdcfe' },
  mcp: {
    title: 'Send Message',
    description:
      'Send a message to an existing agent whose Zen tab is open. Create the agent first with create_agent.',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string', description: 'Target agent id' },
        message: { type: 'string', description: 'Self-contained message' },
        delay_seconds: { type: 'string', description: 'Optional: deliver after this many seconds (max 600)' },
      },
      required: ['agent_id', 'message'],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  title: 'SEND MESSAGE',
  timeout: TOOL_TIMEOUT.agent,
  isReadOnlyAgent: true,
  doc: {
    description: 'Send a message to one agent by agent_id. Required: agent_id and message.',
    examples: [
      {
        params: { agent_id: 'orchestrator', message: 'full self-contained report' },
        note: 'send a message',
      },
    ],
    roleDescriptions: {
      executor:
        `Send your report to the orchestrator. agent_id MUST be orchestrator: you can talk to no other agent and never to the user. Call it exactly once per task, as the LAST call of the turn, after every other tool call has returned. The message must be self-contained: the orchestrator cannot see your tool results. Message layout: TYPE: <RESULT|QUESTION>, STATUS: <OK|BLOCKED>, BODY: <content>.`,
      planner:
        `Send your final message to the orchestrator. agent_id MUST be orchestrator: you can talk to no other agent and never to the user. Use it exactly once per turn, as the LAST call, after all other tool calls are finished. The message is your PLAN, or a BLOCKED/QUESTION message. It must be self-contained: the orchestrator cannot see your tool results.`,
      reviewer:
        `Send your final review to the orchestrator. agent_id MUST be orchestrator: you can talk to no other agent and never to the user. Use it exactly once per turn, as the LAST call, after all other tool calls are finished. The message must be self-contained: the orchestrator cannot see your tool results.`,

      orchestrator:
        "Send a message to one agent by agent_id. Required: agent_id and message. The message follows the Message format in WORKFLOW and is self-contained: the agent cannot see your context or your tool results. The agent's reply arrives later as an incoming message; never predict it. Optional: delay_seconds (integer, max 600) delivers the message later; use it only to retry an agent after a request error.",
    },
    roleExamples: {
      executor: [
        {
          params: {
            agent_id: 'orchestrator',
            message: 'TYPE: RESULT\nSTATUS: OK\nBODY:\n1. DONE: ...',
          },
          note: `report to the orchestrator`,
        },
      ],
      planner: [
        {
          params: {
            agent_id: 'orchestrator',
            message: 'TYPE: PLAN\nSTATUS: OK\nBODY:\n1. GOAL: ...\n2. FILES: ...',
          },
          note: 'deliver the plan',
        },
      ],
      reviewer: [
        {
          params: {
            agent_id: 'orchestrator',
            message:
              `FROM: reviewer\nTO: orchestrator\nTYPE: REVIEW\nSTATUS: OK\nBODY:\n1. VERDICT: APPROVED.\n2. DEFECTS: none.\n3. NOTES: ...\n4. CHECKS RUN: ...`,
          },
          note: `report review to orchestrator`,
        },
      ],

      orchestrator: [
        {
          params: {
            agent_id: 'task_planner',
            message:
              'TYPE: TASK\nGOAL: plan JWT authentication for the API.\nCONTEXT: src/auth/; follow the pattern in src/auth/session.ts.\nINPUT: none\nEXPECTED OUTPUT: a PLAN.',
          },
          note: "send a task to the agent with id 'task_planner'",
        },
        {
          params: {
            agent_id: 'code_writer',
            message:
              `TYPE: PLAN\nGOAL: implement the authentication endpoints.\nCONTEXT: follow the existing project conventions.\nINPUT: [the full PLAN copied from the planner]\nEXPECTED OUTPUT: a RESULT.`,
          },
          note: "send the approved plan to 'code_writer'",
        },
        {
          params: {
            agent_id: 'code_writer',
            message:
              'TYPE: TASK\nGOAL: continue the unfinished task.\nCONTEXT: your last request failed with a rate limit.\nINPUT: [the original task]\nEXPECTED OUTPUT: a RESULT.',
            delay_seconds: 60,
          },
          note: "retry 'code_writer' in 60 seconds after its TYPE: ERROR report",
        },
      ],
    },
  },
  parse: parseSendMessage,
  loadExecutor: async () =>
    new (await import('./send-message.executor')).SendMessageExecutor(),
  loadRenderer: async () =>
    (await import('./send-message.renderer')).SendMessageRenderer,
} satisfies ToolDefinition;
