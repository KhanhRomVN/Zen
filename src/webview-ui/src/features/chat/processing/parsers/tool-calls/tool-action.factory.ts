import type { TagType } from '../../../types/tag.types';
import { getToolParser } from '../../../tools';
import type { ToolAction } from '../../../types/response.types';

export const createToolAction = (
  toolName: string,
  inner: string,
  rawXml: string,
): ToolAction | null => {
  const parse = getToolParser(toolName);
  if (!parse) return null;
  return { type: toolName as TagType, params: parse(inner), rawXml };
};