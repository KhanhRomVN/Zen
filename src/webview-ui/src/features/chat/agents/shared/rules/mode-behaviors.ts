import type { SystemPromptMode } from '@/features/chat/types/agent/prompt.types';

export { MAX_READ_LINES_PER_TURN } from "../../../constants/limits.constants";

export interface ModeBehaviorConfig {
  askConfirmation: 'minimal' | 'moderate' | 'extensive' | 'almost-never';
  commentStyle: 'minimal' | 'standard' | 'comprehensive';
  testBehavior: 'none' | 'propose-existing' | 'write-new';
  explanationLevel: 'one-line' | 'brief' | 'detailed';
  maxBatchSize: number;
  runVerifyAfterChange: boolean;
}

const BASE_MODE_BEHAVIORS: Record<'fast' | 'balanced' | 'thorough', ModeBehaviorConfig> = {
  fast: {
    askConfirmation: 'minimal',
    commentStyle: 'minimal',
    testBehavior: 'none',
    explanationLevel: 'one-line',
    maxBatchSize: 5,
    runVerifyAfterChange: false,
  },
  balanced: {
    askConfirmation: 'moderate',
    commentStyle: 'standard',
    testBehavior: 'propose-existing',
    explanationLevel: 'brief',
    maxBatchSize: 3,
    runVerifyAfterChange: false,
  },
  thorough: {
    askConfirmation: 'extensive',
    commentStyle: 'comprehensive',
    testBehavior: 'write-new',
    explanationLevel: 'detailed',
    maxBatchSize: 2,
    runVerifyAfterChange: true,
  },
};

// ASSUMED: 'short' and 'none' mirror 'fast' (legacy values still persisted by the composer)
export const MODE_BEHAVIORS: Record<SystemPromptMode, ModeBehaviorConfig> = {
  ...BASE_MODE_BEHAVIORS,
  short: BASE_MODE_BEHAVIORS.fast,
  none: BASE_MODE_BEHAVIORS.fast,
};