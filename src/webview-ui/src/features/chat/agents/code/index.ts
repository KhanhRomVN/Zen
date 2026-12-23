/**
 * System-prompt module — public API.
 *
 * Bên ngoài chỉ import từ file này. Nhóm file & luồng ghép prompt: xem README.md.
 */

import { buildPromptForMode } from './prompt/prompt-modes';
import type { SystemPromptMode, PromptModeConfig } from './prompt/prompt-modes';

// ── Build prompt ─────────────────────────────────────────────────────────────
export { buildPromptForMode } from './prompt/prompt-modes';
export type { SystemPromptMode, PromptModeConfig, PromptLengthMode } from './prompt/prompt-modes';

// ── Code style (phong cách code theo mode) & tool format ─────────────────────
export { MODE_BEHAVIORS } from './config';
export type { ModeBehaviorConfig } from './config';
export { DEFAULT_TOOL_FORMAT } from '../../prompts/shared/tool-format';
export type { ToolFormat } from "../../prompts/shared/tool-format";

// ── Sections ─────────────────────────────────────────────────────────────────
export { buildIdentityPrompt } from './prompt/identity';
export { buildWorkflow } from './prompt/workflow';
export { buildConstraints } from './prompt/constraints';
export { buildSystemContext } from './prompt/system-context';
export type { SystemInfo } from "./prompt/system-context";


// ── Tool reference & validation (one lookup per file, all formats) ───────────
export { getToolReference, TOOLS_REFERENCE_XML as TOOLS_REFERENCE } from './prompt/tools-reference';
export { getToolValidation, TOOL_VALIDATION_XML as TOOL_VALIDATION } from './prompt/tool-validation';

// ── Convenience helpers ──────────────────────────────────────────────────────

/** Build system prompt theo mode. */
export const combinePromptsForMode = (config: PromptModeConfig, mode: SystemPromptMode): string => {
  return buildPromptForMode(config, mode);
};
