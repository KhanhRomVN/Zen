import type { ZenModuleCapabilities } from '../../types/zen_module.types';

/**
 * Capabilities for the Executor workflow agent.
 * Uses fixed 'long' promptLength; styleCode follows the orchestrator's choice (no own selector).
 * Supports skill; no features.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: { options: ['long'], default: 'long' },
  styleCode: false,
  skill: true,
  toolFormats: ['xml', 'json'],

};
