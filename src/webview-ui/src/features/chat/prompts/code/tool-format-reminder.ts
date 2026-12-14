/** Short reminder of the tool-call syntax, per format. */

import { TOOL_REGISTRY, type ToolName } from '../shared/tool-names';
import { jsonCall, xmlCall, type CallParams, type ToolFormat } from './tool-format';

const SAMPLES: [ToolName, CallParams][] = [
  [TOOL_REGISTRY.readFile.id, { file_path: 'p', start_line: 1, end_line: 50 }],
  [TOOL_REGISTRY.writeToFile.id, { file_path: 'p', content: 'c' }],
  [TOOL_REGISTRY.replaceInFile.id, { file_path: 'p', old_content: 'o', new_content: 'n' }],
  [TOOL_REGISTRY.listFiles.id, { folder_path: 'p', depth: 2 }],
  [TOOL_REGISTRY.findFiles.id, { file_name: 'f', folder_path: 'p' }],
  [TOOL_REGISTRY.grep.id, { search_term: 's', file_path: 'p' }],
  [TOOL_REGISTRY.deleteFile.id, { file_path: 'p' }],
  [TOOL_REGISTRY.runCommand.id, { command: 'c', folder_path: 'p' }],
  [TOOL_REGISTRY.readSkill.id, { skill_id: 'id' }],
  [TOOL_REGISTRY.conversationTitle.id, { title: 't' }],
];

const xmlSample = (tool: ToolName, params: CallParams): string =>
  tool === TOOL_REGISTRY.readSkill.id || tool === TOOL_REGISTRY.conversationTitle.id
    ? `<${tool}>${Object.values(params)[0]}</${tool}>`
    : xmlCall(tool, params);

export const buildToolFormatReminder = (toolFormat: ToolFormat): string => {
  const isJson = toolFormat === 'json';
  const header = isJson
    ? '# TOOL CALL FORMAT (JSON, each call is one object in its own json code fence)'
    : '# TOOL CALL FORMAT (XML)';
  const call = isJson ? jsonCall : xmlSample;
  return [header, ...SAMPLES.map(([tool, params]) => call(tool, params))].join('\n');
};
