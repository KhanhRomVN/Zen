import type { ZenModuleCapabilities } from '../../types/zen_module.types';

export type SystemPromptMode = 'fast' | 'balanced' | 'thorough' | 'short' | 'none';

export const MAX_READ_LINES_PER_TURN = 1500;

export interface ModeBehaviorConfig {
  askConfirmation: 'minimal' | 'moderate' | 'extensive' | 'almost-never';
  commentStyle: 'minimal' | 'standard' | 'comprehensive';
  testBehavior: 'none' | 'propose-existing' | 'write-new';
  explanationLevel: 'one-line' | 'brief' | 'detailed';
  readBeforeEdit: boolean;
  maxBatchSize: number;
  runVerifyAfterChange: boolean;
}

const BASE_MODE_BEHAVIORS: Record<'fast' | 'balanced' | 'thorough', ModeBehaviorConfig> = {
  fast: {
    askConfirmation: 'minimal',
    commentStyle: 'minimal',
    testBehavior: 'none',
    explanationLevel: 'one-line',
    readBeforeEdit: true,
    maxBatchSize: 5,
    runVerifyAfterChange: false,
  },
  balanced: {
    askConfirmation: 'moderate',
    commentStyle: 'standard',
    testBehavior: 'propose-existing',
    explanationLevel: 'brief',
    readBeforeEdit: true,
    maxBatchSize: 3,
    runVerifyAfterChange: false,
  },
  thorough: {
    askConfirmation: 'extensive',
    commentStyle: 'comprehensive',
    testBehavior: 'write-new',
    explanationLevel: 'detailed',
    readBeforeEdit: true,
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

export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: { options: ['none', 'short', 'medium', 'long'], default: 'long' },
  styleCode: { options: Object.keys(BASE_MODE_BEHAVIORS), default: 'balanced' },
  skill: true,
  toolFormats: ['xml', 'json'],
};
