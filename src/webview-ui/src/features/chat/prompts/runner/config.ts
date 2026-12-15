import type { ZenModuleCapabilities } from "../../types/zen_module.types";

/**
 * Capabilities for the Runner workflow agent (long-running, high-output jobs).
 * Fixed 'long' promptLength, no skill support.
 */
export const CAPABILITIES: ZenModuleCapabilities = {
  promptLength: { options: ["long"], default: "long" },
  styleCode: false,
  skill: false,
  toolFormats: ["xml", "json"],
};