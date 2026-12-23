/**
 * ------------------------------------------------------------------
 * Response Content Service
 * ------------------------------------------------------------------
 * Xử lý thuần (không React) cho nội dung response: MCP tool event và
 * chuẩn hoá content theo provider.
 *
 * Main features:
 * - applyMcpToolEvent          : Gộp một mcp_tool_event vào danh sách tool calls
 * - buildMcpToolCallsContent   : Format tool calls thành content hiển thị
 * - transformStreamContent     : Chuẩn hoá content cuối stream theo provider
 * ------------------------------------------------------------------
 */

import type { ToolFormat } from '@/shared/types/tool-format';
import { cleanClaudeSandboxTools } from '../../../processing/normalizers/claude-sandbox-tool.normalizer';
import {
  formatToolCalls,
  hasDeepseekDSML,
  processDeepseekContent,
} from '../../../processing/transformers/deepseek-dsml.transformer';


export const applyMcpToolEvent = (current: any[], toolEvent: any) => {
  const calls: any[] = [...current];
  const index = calls.findIndex((c) => c.call_id === toolEvent.call_id);
  const record = {
    ...calls[index],
    call_id: toolEvent.call_id,
    name: toolEvent.name,
    ...(toolEvent.phase === 'call'
      ? { arguments: toolEvent.arguments ?? {} }
      : { output: toolEvent.output ?? '', is_error: !!toolEvent.is_error }),
  };
  if (index === -1) calls.push(record);
  else calls[index] = record;
  return { calls, record, index: index === -1 ? calls.length - 1 : index };
};

export const buildMcpToolCallsContent = (calls: any[], toolFormat: ToolFormat): string =>
  formatToolCalls(
    calls.map((c) => ({ tool: c.name, params: c.arguments ?? {} })),
    toolFormat,
  );

interface TransformStreamContentParams {
  content: string;
  providerId?: string;
  toolFormat: ToolFormat;
  mcpToolCalls: any[];
}

export const transformStreamContent = ({
  content,
  providerId,
  toolFormat,
  mcpToolCalls,
}: TransformStreamContentParams): { content: string; dsmlConvertFailed?: boolean } => {
  const provider = (providerId ?? '').toLowerCase();
  let finalContent = content;
  let dsmlConvertFailed: boolean | undefined;

  // Path mapping luôn bật vì claude.ai web dùng sandbox path
  // /home/claude/work/... cần convert về workspace.
  if (provider === 'claude') {
    finalContent = cleanClaudeSandboxTools(content);
  } else if (provider === 'deepseek') {
    const dsmlDetected = hasDeepseekDSML(content);
    const processed = processDeepseekContent(content, toolFormat);
    if (processed.convertedToolCount > 0) {
      finalContent = processed.content;
    }
    dsmlConvertFailed = dsmlDetected && hasDeepseekDSML(processed.content);
  }

  if (mcpToolCalls.length > 0) {
    finalContent = `${buildMcpToolCallsContent(mcpToolCalls, toolFormat)}\n\n${finalContent}`;
  }

  return { content: finalContent, dsmlConvertFailed };
};