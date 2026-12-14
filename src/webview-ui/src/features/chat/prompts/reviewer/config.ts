import type { ZenModuleCapabilities } from '../../types/zen_module.types';

/**
 * Capabilities for the Reviewer workflow agent.
 * No promptLength, no styleCode; supports skill; no features.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: false,
  styleCode: false,
  skill: true,
  toolFormats: ['xml', 'json'],

};
