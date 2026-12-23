/**
 * ------------------------------------------------------------------
 * Assistant Parse Service
 * ------------------------------------------------------------------
 * Parse response của assistant và gắn parsed/parseDebugInfo (hoặc trạng thái lỗi) vào message.
 *
 * Main features:
 * - parseAssistantMessage : Parse message, trả về parsed + cờ lỗi; mutate message như luồng cũ
 * ------------------------------------------------------------------
 */

import type { ToolFormat } from '@/shared/types/tool-format';
import type { Message } from '../../../types/chat/message.types';
import { parseAIResponse } from '../../../processing/parsers/response/response.parser';
import { buildParseDebugInfo } from './parse_debug_info.service';

export const parseAssistantMessage = (
  assistantMessage: Message,
  toolFormat: ToolFormat,
): { parsed: any; hasParsingError: boolean } => {
  let parsed: any = null;

  try {
    // Parse rawResponse (includes thinking) instead of content
    const contentToParse = assistantMessage.rawResponse || assistantMessage.content;
    parsed = parseAIResponse(contentToParse, toolFormat);
    assistantMessage.parsed = parsed;
    assistantMessage.parseDebugInfo = buildParseDebugInfo(parsed);
    return { parsed, hasParsingError: false };
  } catch (parseError) {
    const errorDetails = parseError instanceof Error ? parseError.message : 'Unknown parsing error';

    const originalContent = assistantMessage.rawResponse || assistantMessage.content;
    assistantMessage.content = `Error: Failed to parse response\n\nDetails: ${errorDetails}\n\n**Note:** The response was received but could not be displayed due to malformed content. This usually happens when tool calls are missing closing tags.\n\nYou can try:\n- Regenerating the response\n- Asking the assistant to fix the issue`;
    assistantMessage.isError = true;
    assistantMessage.parseDebugInfo = {
      totalActions: 0,
      successfulActions: 0,
      failedActions: 0,
      actions: [],
      parseError: {
        message: errorDetails,
        rawContent: originalContent?.substring(0, 500) || '(empty)',
      },
    };
    return { parsed, hasParsingError: true };
  }
};