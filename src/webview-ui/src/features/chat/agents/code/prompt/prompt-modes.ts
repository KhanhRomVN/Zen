import type { SystemPromptMode } from '../config';
import { DEFAULT_TOOL_FORMAT, type ToolFormat } from '../../../prompts/shared/tool-format';
import type { SystemInfo } from './system-context';
import { buildIdentityPrompt } from './identity';
import { buildWorkflow } from './workflow';
import { buildConstraints } from './constraints';
import { buildLoggingRules } from '../../../prompts/shared/logging';

import { getToolReference } from './tools-reference';
import { buildMcpToolList } from '../../../tools/tool-docs';
import { getToolValidation } from './tool-validation';
import { buildSystemContext } from './system-context';
import { buildMcpConnectorSection, type McpEndpointInfo } from '../../../prompts/shared/mcp-connector';

export type { SystemPromptMode } from '../config';
export type { McpEndpointInfo } from '../../../prompts/shared/mcp-connector';

export type PromptLengthMode = 'short' | 'medium' | 'long' | 'none';

export interface PromptModeConfig {
  language: string;
  systemInfo: SystemInfo;
  promptLengthMode?: PromptLengthMode;
  toolFormat?: ToolFormat;
  mcpEndpoint?: McpEndpointInfo;
  projectId?: string;
  connectionType?: string;
  mcpToolNames?: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Sections
// ─────────────────────────────────────────────────────────────────────────────

/** Everything a section builder may need. */
interface BuildContext {
  mode: SystemPromptMode;
  language: string;
  systemInfo: SystemInfo;
  toolFormat: ToolFormat;
  mcpEndpoint?: McpEndpointInfo;
  projectId?: string;
  connectionType?: string;
  mcpToolNames?: string[];
}

type SectionKey =
  | 'validation'
  | 'reference'
  | 'identity'
  | 'workflow'
  | 'constraints'
  | 'logging'
  | 'mcpConnector'
  | 'systemContext';

const SECTION_BUILDERS: Record<SectionKey, (ctx: BuildContext) => string> = {
  validation: ({ toolFormat }) => getToolValidation(toolFormat),
  reference: ({ toolFormat, connectionType, mcpToolNames }) =>
    connectionType === 'mcp' ? buildMcpToolList(mcpToolNames) : getToolReference(toolFormat),

  identity: ({ language, mode, toolFormat }) => buildIdentityPrompt(language, mode, toolFormat),
  workflow: ({ mode, toolFormat }) => buildWorkflow(mode, toolFormat),
  constraints: ({ mode, language, toolFormat }) => buildConstraints(mode, language, toolFormat),
  logging: ({ toolFormat, mode }) => buildLoggingRules(toolFormat, mode),
  mcpConnector: ({ mcpEndpoint, projectId }) => buildMcpConnectorSection(mcpEndpoint, projectId),
  systemContext: ({ systemInfo, mode }) => buildSystemContext(systemInfo, mode),
};

const LENGTH_PLANS: Record<Exclude<PromptLengthMode, 'none'>, readonly SectionKey[]> = {
  // Ultra compact: tool reference + minimal identity/workflow + system context.
  short: ['reference', 'identity', 'workflow', 'mcpConnector', 'systemContext'],
  medium: [
    'validation',
    'reference',
    'identity',
    'workflow',
    'constraints',
    'logging',
    'mcpConnector',
    'systemContext',
  ],
  long: [
    'validation',
    'reference',
    'identity',
    'workflow',
    'constraints',
    'logging',
    'mcpConnector',
    'systemContext',
  ],
};

// MCP gọi tool qua connector: không cần validation/example/logging theo format text.
const MCP_EXCLUDED_SECTIONS: readonly SectionKey[] = ['validation', 'logging'];

const SECTION_SEPARATOR = '\n\n---\n\n';

export function buildPromptForMode(config: PromptModeConfig, mode: SystemPromptMode): string {
  const {
    language,
    systemInfo,
    promptLengthMode = 'long',
    toolFormat = DEFAULT_TOOL_FORMAT,
    mcpEndpoint,
    projectId,
    connectionType,
    mcpToolNames,
  } = config;

  if (promptLengthMode === 'none') return '';

  const ctx: BuildContext = {
    mode,
    language,
    systemInfo,
    toolFormat,
    mcpEndpoint,
    projectId,
    connectionType,
    mcpToolNames,
  };
  const isMcp = connectionType === 'mcp';
  return LENGTH_PLANS[promptLengthMode]
    .filter((key) => !(isMcp && MCP_EXCLUDED_SECTIONS.includes(key)))
    .map((key) => SECTION_BUILDERS[key](ctx))
    .filter(Boolean)
    .join(SECTION_SEPARATOR);
}
