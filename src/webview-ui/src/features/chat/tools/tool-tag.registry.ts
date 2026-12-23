/**
 * ------------------------------------------------------------------
 * Tool Tag Registry
 * ------------------------------------------------------------------
 * Registry hợp nhất các tag UI và tag tool, kèm hàm tra nhãn và danh sách tag.
 *
 * Main features:
 * - TAG_REGISTRY  : Map id tag sang TagDefinition
 * - getToolLabel() : Lấy nhãn hiển thị của tool
 * - getAllToolTypes() : Lấy danh sách id tool
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { TOOL_DEFS } from './tool.registry';
import { TOOL_IDS } from './tool-ids';
import type { TagDefinition } from '../types/tool/tag.types';

// ============= TAG REGISTRY =============
export const TAG_REGISTRY: Record<string, TagDefinition> = {
  ...Object.fromEntries(
    TOOL_DEFS.map((def) => [
      def.id,
      {
        id: def.id,
        title: def.title,
        timeout: def.timeout,
        features: def.features,
      } as TagDefinition,
    ]),
  ),
  [TOOL_IDS.MARKDOWN]: { id: TOOL_IDS.MARKDOWN, title: null },
  [TOOL_IDS.THINKING]: { id: TOOL_IDS.THINKING, title: null },
  [TOOL_IDS.QUESTION]: { id: TOOL_IDS.QUESTION, title: 'QUESTION' },
};

// ============= HELPER FUNCTIONS =============

/**
 * Lấy tag definition (bao gồm cả tool và ui tag)
 */
export const getTagDef = (type: string): TagDefinition | undefined => {
  return TAG_REGISTRY[type];
};

/**
 * Lấy tất cả tool types (chỉ tools)
 */
export const getAllToolTypes = (): string[] =>
  TOOL_DEFS.filter((def) => !def.hidden).map((def) => def.id);

/**
 * Check if a tool should show file stats
 */
export const shouldShowFileStats = (toolType: string): boolean => {
  return getTagDef(toolType)?.features?.showFileStats ?? false;
};

/**
 * Check if a tool should validate fuzzy match before execution
 */
export const shouldValidateFuzzyMatch = (toolType: string): boolean => {
  return getTagDef(toolType)?.features?.validateFuzzyMatch ?? false;
};

/**
 * Get timeout (ms) for a tool. Default: 60000ms (60s)
 */
export const getToolTimeout = (toolType: string): number => {
  return getTagDef(toolType)?.timeout ?? 60000;
};

/**
 * Check if a tool type is clickable (i.e., it's a tool, not a UI tag)
 * UI tags are not clickable because they're just display content
 */
export const isToolClickable = (type: string): boolean => {
  return TOOL_DEFS.some((def) => def.id === type && !def.hidden);
};

/**
 * Get the display label for a tool type from TAG_REGISTRY
 * Returns the title field, or a formatted version of the tool type if not found
 */
export const getToolLabel = (toolType: string): string => {
  return TAG_REGISTRY[toolType]?.title ?? toolType.toUpperCase().replace(/_/g, ' ');
};