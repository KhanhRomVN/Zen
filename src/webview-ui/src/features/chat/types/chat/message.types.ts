/**
 * ------------------------------------------------------------------
 * Message Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu lõi cho một message trong chat, gồm nội dung, usage,
 * thông tin provider, file đính kèm và thông tin debug khi parse.
 *
 * Main types:
 * - Message : Một lượt chat (user/assistant/system)
 * - Question, QuestionAnswer, QuestionType : Re-export từ question.types
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ParsedResponse } from './response.types';
import type { Question, QuestionAnswer, QuestionType } from '../tool/question.types';

// ─── Types ──────────────────────────────────────────────────────────────
export type { Question, QuestionAnswer, QuestionType };

/** Core message type representing a single chat turn. */
export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  token_usage?: number;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  /** IDs of tool actions that generated this message. */
  actionIds?: string[];
  uiHidden?: boolean;
  isCancelled?: boolean;
  conversationId?: string;
  providerId?: string;
  modelId?: string;
  accountId?: string;
  websiteUrl?: string;
  email?: string;
  isError?: boolean;
  selectedOption?: string;
  questionAnswers?: Record<string, QuestionAnswer>;
  thinking?: string;
  mcpToolCalls?: Array<{
    name: string;
    arguments?: Record<string, unknown>;
    output?: string;
    is_error?: boolean;
  }>;
  clickedActions?: string[];
  rejectedActions?: string[];
  /** DeepSeek parent_message_id for revert support. */
  response_message_id?: string;
  /** Qwen: fid (UUID) of the user message as sent to the provider. Used for regenerate/edit. */
  providerFid?: string;
  /** Qwen: parent_message_id that was active when this user message was sent. Used for regenerate/edit. */
  providerParentId?: string;
  /** Pre-parsed message content (cached for performance) */
  parsed?: ParsedResponse;
  /** Raw API request body (JSON string) sent to LLM provider. */
  rawRequest?: string;
  /** Raw API response content accumulated from SSE stream. */
  rawResponse?: string;
  hasReceivedContent?: boolean;
  /** Uploaded files sent with this message */
  uploadedFiles?: Array<{
    id: string;
    name: string;
    size: number;
    type: string;
    content: string;
    file_id?: string;
  }>;
  /** Attached items (files/folders/snippets) sent with this message */
  attachedItems?: Array<{
    id: string;
    path: string;
    type: 'file' | 'external' | 'text-snippet';
    content?: string;
    lineCount?: number;
  }>;
  /** Parse debug information for troubleshooting parse errors */
  parseDebugInfo?: {
    totalActions: number;
    successfulActions: number;
    failedActions: number;
    actions: Array<{
      index: number;
      type: string;
      params: Record<string, any>;
      status: 'success' | 'error';
      errorMessage?: string;
      errorCode?: string;
      extractedParams?: Array<{
        name: string;
        found: boolean;
        length?: number;
      }>;
    }>;
    contentBlocks?: Array<{
      index: number;
      type: string;
      contentLength: number;
      language?: string;
      actionIndex?: number;
    }>;
    contentBlockStats?: Record<string, number>;
    parseError?: {
      message: string;
      rawContent: string;
    };
  };
}
