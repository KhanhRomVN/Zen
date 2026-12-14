import { TOOL_DEFS } from './tool.registry';
import { TOOL_IDS, UI_TAG_IDS } from './tool-ids';
import type { TagDefinition } from '../types/tag.types';

// ============= UI TAG REGISTRY =============
const UI_TAG_REGISTRY: Record<string, TagDefinition> = {
  [UI_TAG_IDS.MARKDOWN]: {
    id: UI_TAG_IDS.MARKDOWN,
    title: null,
    category: 'ui',
  },
  [UI_TAG_IDS.THINKING]: {
    id: UI_TAG_IDS.THINKING,
    title: null,
    category: 'ui',
  },
  [UI_TAG_IDS.QUESTION]: {
    id: UI_TAG_IDS.QUESTION,
    title: 'QUESTION',
    category: 'ui',
  },
};

// ============= UNIFIED TAG REGISTRY =============
export const TAG_REGISTRY: Record<string, TagDefinition> = {
  ...Object.fromEntries(
    TOOL_DEFS.map((def) => [
      def.id,
      {
        id: def.id,
        title: def.title,
        category: def.category ?? 'tool',
        timeout: def.timeout,
        features: def.features,
      } as TagDefinition,
    ]),
  ),
  ...UI_TAG_REGISTRY,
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
export const getAllToolTypes = (): string[] => {
  return Object.entries(TAG_REGISTRY)
    .filter(([_, def]) => def.category === 'tool')
    .map(([key]) => key);
};

/**
 * Check if a tool should show file stats
 */
export const shouldShowFileStats = (toolType: string): boolean => {
  const tag = getTagDef(toolType);
  return tag?.category === 'tool' ? (tag.features?.showFileStats ?? false) : false;
};

/**
 * Check if a tool should validate fuzzy match before execution
 */
export const shouldValidateFuzzyMatch = (toolType: string): boolean => {
  const tag = getTagDef(toolType);
  return tag?.category === 'tool' ? (tag.features?.validateFuzzyMatch ?? false) : false;
};

/**
 * Get timeout (ms) for a tool. Default: 60000ms (60s)
 */
export const getToolTimeout = (toolType: string): number => {
  const tag = getTagDef(toolType);
  return tag?.category === 'tool' ? (tag.timeout ?? 60000) : 60000;
};

/**
 * Check if a tool type is clickable (i.e., it's a tool, not a UI tag)
 * UI tags are not clickable because they're just display content
 */
export const isToolClickable = (type: string): boolean => {
  const tag = getTagDef(type);
  return tag?.category === 'tool';
};

/**
 * Get the display label for a tool type from TAG_REGISTRY
 * Returns the title field, or a formatted version of the tool type if not found
 */
export const getToolLabel = (toolType: string): string => {
  return TAG_REGISTRY[toolType]?.title ?? toolType.toUpperCase().replace(/_/g, ' ');
};