import { parseAIResponseJson } from './formats/json-format.parser';
import { parseAIResponseXml } from './formats/xml-format.parser';
import { getToolLogic } from '../../../tools/tool-logic';
import type { ParsedResponse, ToolAction } from '../../../types/response.types';

export type { ParsedResponse, ToolAction } from '../../../types/response.types';

const truncateAfterCreateAgent = (parsed: ParsedResponse): ParsedResponse => {
  const cutIdx = parsed.actions.findIndex((a) => a.type === 'create_agent');
  if (cutIdx === -1) return parsed;
  const blockIdx = parsed.contentBlocks.findIndex(
    (b: any) => b.type === 'tool' && b.actionIndex === cutIdx,
  );
  return {
    ...parsed,
    actions: parsed.actions.slice(0, cutIdx + 1),
    contentBlocks:
      blockIdx === -1 ? parsed.contentBlocks : parsed.contentBlocks.slice(0, blockIdx + 1),
  };
};

export const parseAIResponse = (
  content: string,
  toolFormat: 'xml' | 'json' = 'xml',
): ParsedResponse => truncateAfterCreateAgent(parseAIResponseRaw(content, toolFormat));

const parseAIResponseRaw = (
  content: string,
  toolFormat: 'xml' | 'json' = 'xml',
): ParsedResponse => {
  if (toolFormat === 'json') {
    return parseAIResponseJson(content, {
      followupQuestion: null,
      followupOptions: null,
      taskName: null,
      actions: [],
      contentBlocks: [],
      displayText: '',
      question: null,
    });
  }
  return parseAIResponseXml(content);
};

export const formatActionForDisplay = (action: ToolAction): string =>
  getToolLogic(action.type)?.formatAction?.(action) ?? '';
