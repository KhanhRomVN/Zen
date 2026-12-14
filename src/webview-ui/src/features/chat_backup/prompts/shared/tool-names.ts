import {
  TOOL_REGISTRY,
  FILE_TOOLS,
  type DocToolName,
} from "../../tools/tool-docs";

export { TOOL_REGISTRY, FILE_TOOLS };
export type ToolName = DocToolName;

export const CODE_VALID_TOOLS: ToolName[] = [...FILE_TOOLS, TOOL_REGISTRY.conversationTitle.id];
export const EXECUTOR_VALID_TOOLS: ToolName[] = [...FILE_TOOLS, TOOL_REGISTRY.sendMessage.id];

export const toolList = (tools: readonly ToolName[]): string =>
  tools.map((tool) => `\`${tool}\``).join(", ");

export const INVENTED_FILE_TOOLS_XML = `<search_files>   ❌ → use <${TOOL_REGISTRY.grep.id}> or <${TOOL_REGISTRY.findFiles.id}>
<replace_file>   ❌ → use <${TOOL_REGISTRY.replaceInFile.id}>
<edit_file>      ❌ → use <${TOOL_REGISTRY.replaceInFile.id}> or <${TOOL_REGISTRY.writeToFile.id}>
<create_file>    ❌ → use <${TOOL_REGISTRY.writeToFile.id}>
<update_file>    ❌ → use <${TOOL_REGISTRY.replaceInFile.id}>
<modify_file>    ❌ → use <${TOOL_REGISTRY.replaceInFile.id}>
<get_file>       ❌ → use <${TOOL_REGISTRY.readFile.id}>`;

export const INVENTED_FILE_TOOLS_JSON = `{"tool":"search_files"}     ❌ → use "${TOOL_REGISTRY.grep.id}" or "${TOOL_REGISTRY.findFiles.id}"
{"tool":"replace_file"}     ❌ → use "${TOOL_REGISTRY.replaceInFile.id}"
{"tool":"edit_file"}        ❌ → use "${TOOL_REGISTRY.replaceInFile.id}" or "${TOOL_REGISTRY.writeToFile.id}"
{"tool":"create_file"}      ❌ → use "${TOOL_REGISTRY.writeToFile.id}"
{"tool":"update_file"}      ❌ → use "${TOOL_REGISTRY.replaceInFile.id}"
{"tool":"modify_file"}      ❌ → use "${TOOL_REGISTRY.replaceInFile.id}"
{"tool":"get_file"}         ❌ → use "${TOOL_REGISTRY.readFile.id}"`;