/**
 * ------------------------------------------------------------------
 * Response Finalizer Service
 * ------------------------------------------------------------------
 * Quyết định bước tiếp theo sau khi parse response (thuần, không React).
 *
 * Main features:
 * - decidePostResponse       : Chọn complete / retry no-tag / chạy tool
 * ------------------------------------------------------------------
 */

import { MAX_NO_TAG_RETRY } from '../../../constants/chat-retry.constants';
import { indexToolActions, type IndexedToolAction } from '../../../services/tool_action.service';

interface DecidePostResponseParams {
  parsed: any;
  hasParsingError: boolean;
  dsmlConvertFailed: boolean;
  noTagRetryCount: number;
  hasToolHandler: boolean;
}

export type PostResponseDecision =
  | { type: 'complete'; noTagRetryCount: number; consumedDsmlFlag: boolean }
  | { type: 'retry'; noTagRetryCount: number; consumedDsmlFlag: boolean }
  | {
      type: 'tools';
      actions: IndexedToolAction[];
      noTagRetryCount: number;
      consumedDsmlFlag: boolean;
    };

export const decidePostResponse = ({
  parsed,
  hasParsingError,
  dsmlConvertFailed,
  noTagRetryCount,
  hasToolHandler,
}: DecidePostResponseParams): PostResponseDecision => {
  if (!hasParsingError && parsed && parsed.onlyThinkingDetected) {
    console.warn(
      '[Zen][sendMessage] ⚠️ Only-thinking response detected - completing without retry',
    );
    return { type: 'complete', noTagRetryCount, consumedDsmlFlag: false };
  }

  let nextRetryCount = noTagRetryCount;
  let consumedDsmlFlag = false;

  if (!hasParsingError && parsed) {
    consumedDsmlFlag = true;
    if (!dsmlConvertFailed) {
      nextRetryCount = 0;
    } else if (noTagRetryCount < MAX_NO_TAG_RETRY) {
      nextRetryCount = noTagRetryCount + 1;
      console.warn(
        `[DEBUG][NoTagRetry] No TAG_REGISTRY match → retry ${nextRetryCount}/${MAX_NO_TAG_RETRY}`,
      );
      return { type: 'retry', noTagRetryCount: nextRetryCount, consumedDsmlFlag };
    } else {
      console.warn(
        `[DEBUG][NoTagRetry] Retry limit reached (${MAX_NO_TAG_RETRY}) → giving up, keeping response as-is`,
      );
      nextRetryCount = 0;
    }
  }

  if (!hasParsingError && parsed && hasToolHandler && parsed.actions?.length > 0) {
    const actions = indexToolActions(parsed.actions);
    if (actions.length > 0) {
      return { type: 'tools', actions, noTagRetryCount: nextRetryCount, consumedDsmlFlag };
    }
  }

  return { type: 'complete', noTagRetryCount: nextRetryCount, consumedDsmlFlag };
};