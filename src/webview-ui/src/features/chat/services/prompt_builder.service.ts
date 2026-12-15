import { combinePromptsForMode } from '../prompts/code';
import type { McpEndpointInfo } from '../prompts/code/mcp-connector';
import { ProviderConnectionStore } from '../stores/provider_connection.store';
import { getActiveMcpToolNames } from '../mcp/mcp-tool-sets';
import type { SystemPromptMode, PromptLengthMode } from '../prompts/code';

import { buildAgentPrompt, isWorkflowAgentId } from '../prompts/agent-prompts';

import { extensionService } from '@/shared/platform/extension.service';
import { listInstalledSkills, readSkillContent } from '@/features/marketplace/marketplace.exports';

export interface PromptBuilderOptions {
  content: string;
  isReq1: boolean;
  skipFirstRequestLogic: boolean;
  aiLanguage: string;
  treeView: string;
  files?: any[];
  userRequestCount: number;
  systemPromptMode?: SystemPromptMode;
  promptLengthMode?: PromptLengthMode;
  useSkillEnabled?: boolean;
  providerId?: string;
  toolFormat?: 'xml' | 'json';
  workflowAgentId?: string | null;
  mcpEndpoint?: McpEndpointInfo;
  projectId?: string;
}

export class PromptBuilder {
  static async buildPrompt(options: PromptBuilderOptions): Promise<string> {
    const {
      content,
      isReq1,
      skipFirstRequestLogic,
      aiLanguage,
      treeView,
      files,
      systemPromptMode,
      promptLengthMode,
      useSkillEnabled,
      providerId,
      toolFormat,
      workflowAgentId,
      mcpEndpoint,
      projectId,
    } = options;

    const isMcpProvider = ProviderConnectionStore.get(providerId) === 'mcp';
    const mcp = isMcpProvider
      ? {
          connectionType: 'mcp',
          mcpToolNames: getActiveMcpToolNames(),
          mcpEndpoint,
          projectId,
        }
      : undefined;

    let systemPrompt = '';
    let attachedContextStr = '';

    // Build system prompt for first request
    if (isReq1) {
      systemPrompt = await this.buildSystemPrompt(
        aiLanguage,
        treeView,
        systemPromptMode,
        promptLengthMode,
        useSkillEnabled,
        toolFormat,
        workflowAgentId,
        mcp,
      );
    }

    // Build attached context
    if (files && files.length > 0) {
      attachedContextStr = await this.buildAttachedContext(files);
      attachedContextStr += await this.buildSelectedSkillsSection(files);
    }

    // Build full content
    // Skip wrapping for tool execution results (they start with "Output:" or "[tool_name for '...'] Result:")
    const trimmedContent = content.trim();
    const isToolResult =
      trimmedContent.startsWith('Output:') ||
      trimmedContent.startsWith('<agent-message') ||
      /^\[.+?\] Result:/.test(trimmedContent); // Match any tool result format: [tool_name ...] Result:
    const fullContent =
      skipFirstRequestLogic || isToolResult
        ? content
        : `## User Message\n<user-message>\n${content}\n</user-message>`;

    // 🔧 Detect malformed tool errors in content and add XML syntax reminder
    // Only add when skipFirstRequestLogic=true (tool results, not wrapped in user-message)
    let xmlSyntaxReminder = '';
    const hasMalformedError =
      content.includes('MISSING_PARAMS') ||
      content.includes('INVALID_XML') ||
      content.includes('MALFORMED_TOOL') ||
      content.includes('PARSE_ERROR');

    // Combine all parts
    const promptPayload = isReq1
      ? `${systemPrompt}${attachedContextStr}${xmlSyntaxReminder}\n\n${fullContent}`
      : `${attachedContextStr}${xmlSyntaxReminder}\n\n${fullContent}`;

    return promptPayload.trim();
  }

  private static async buildSystemPrompt(
    aiLanguage: string,
    treeView: string,
    systemPromptMode?: SystemPromptMode,
    promptLengthMode?: PromptLengthMode,
    useSkillEnabled?: boolean,
    toolFormat?: 'xml' | 'json',
    workflowAgentId?: string | null,
    mcp?: {
      connectionType: string;
      mcpToolNames: string[];
      mcpEndpoint?: McpEndpointInfo;
      projectId?: string;
    },
  ): Promise<string> {
    let systemInfo = {
      os: 'Unknown OS',
      ide: 'Zen IDE',
      shell: 'unknown',
      homeDir: '~',
      cwd: '.',
      language: aiLanguage,
      maxFilesPerSession: 3,
    };

    try {
      const fetchedInfo = await extensionService.getSystemInfo();
      if (fetchedInfo?.data) {
        systemInfo = {
          ...systemInfo,
          ...fetchedInfo.data,
          language: aiLanguage,
          maxFilesPerSession: 3,
        };
      }
    } catch (e) {
      console.warn('[PromptBuilder] Failed to fetch system info:', e);
    }

    const effectiveLang = aiLanguage;

    if (workflowAgentId && isWorkflowAgentId(workflowAgentId)) {
      const agentPrompt = buildAgentPrompt(workflowAgentId, {
        language: effectiveLang,
        systemInfo: systemInfo as any,
        promptLengthMode: promptLengthMode || 'long',
        toolFormat: toolFormat ?? 'xml',
        mode: systemPromptMode || 'balanced',
      });
      if (!agentPrompt || workflowAgentId === 'orchestrator' || workflowAgentId === 'runner')
        return agentPrompt;
      return `${agentPrompt}${await this.buildSkillsSection(systemInfo.homeDir)}`;
    }

    if (promptLengthMode === 'none') return '';

    const mode: SystemPromptMode = systemPromptMode || 'balanced';

    // Use combinePromptsForMode to support simple/medium/promax modes.
    // systemInfo cast to any to satisfy PromptModeConfig shape (SystemInfo compatible).
    const systemPrompt = combinePromptsForMode(
      {
        language: effectiveLang,
        systemInfo: systemInfo as any,
        promptLengthMode: promptLengthMode || 'long',
        toolFormat: toolFormat ?? 'xml',
        ...(mcp ?? {}),
      },
      mode,
    );

    if (!systemPrompt) return systemPrompt;

    const skillsSection = await this.buildSkillsSection(systemInfo.homeDir);
    return `${systemPrompt}${skillsSection}`;
  }

  /**
   * Tạo section "Available Skills" từ các skill đã cài trong ~/.khanhromvn-zen/skills.
   * Trả về chuỗi rỗng nếu chưa cài skill nào hoặc đọc danh sách thất bại.
   */
  private static async buildSkillsSection(homeDir: string): Promise<string> {
    try {
      const skills = (await listInstalledSkills()).filter((s) => !!s.slug);
      if (skills.length === 0) return '';

      const lines = skills.map((s) => {
        const desc = (s.description || '').replace(/\s+/g, ' ').trim();
        const shortDesc = desc.length > 200 ? `${desc.slice(0, 200)}…` : desc;
        return `- **${s.name}** (skill_id: ${s.slug}): ${shortDesc}`;
      });

      return `\n\n## Available Skills\nInstalled skills you can use. When a task matches a skill's description, call read_skill with its skill_id to load the full instructions before acting.\n${lines.join('\n')}`;
    } catch (e) {
      console.warn('[PromptBuilder] Failed to load installed skills:', e);
      return '';
    }
  }

  private static async buildAttachedContext(files: any[]): Promise<string> {
    const attachedItems = files.filter(
      (f: any) =>
        f.id?.startsWith('attached-') ||
        f.id?.startsWith('terminal-') ||
        f.id?.startsWith('snippet-') || // 🚀 NEW: Support text snippets
        f.id?.startsWith('external-'), // 🚀 NEW: Support external files
    );

    if (attachedItems.length === 0) return '';

    let attachedContextStr = '\n\n## Attached Context\n';

    const fileItems = attachedItems.filter((f: any) => f.type === 'file');
    const terminalItems = attachedItems.filter((f: any) => f.type === 'terminal');
    const snippetItems = attachedItems.filter((f: any) => f.type === 'text-snippet'); // 🚀 NEW
    const externalItems = attachedItems.filter((f: any) => f.type === 'external'); // 🚀 NEW

    if (fileItems.length > 0) {
      attachedContextStr += '\n### Files\n';
      fileItems.forEach((f: any) => {
        attachedContextStr += `- ${f.path}\n`;
      });
    }

    if (terminalItems.length > 0) {
      attachedContextStr += '\n### Terminals\n';
      terminalItems.forEach((f: any) => {
        attachedContextStr += `- terminal_id: ${f.path}\n`;
      });
    }

    // 🚀 NEW: Handle text snippets
    if (snippetItems.length > 0) {
      attachedContextStr += '\n### Text Snippets\n';
      snippetItems.forEach((f: any, index: number) => {
        attachedContextStr += `#### Snippet[${index + 1}] (${f.lineCount || 0} lines)\n\`\`\`\n${f.content || ''}\n\`\`\`\n`;
      });
    }

    // 🚀 NEW: Handle external files
    if (externalItems.length > 0) {
      attachedContextStr += '\n### External Files\n';
      externalItems.forEach((f: any) => {
        attachedContextStr += `#### ${f.path}\n\`\`\`\n${f.content || ''}\n\`\`\`\n`;
      });
    }

    return attachedContextStr;
  }

  /**
   * Nội dung SKILL.md của các skill người dùng chọn — nhúng thẳng vào prompt,
   * không thuộc "Attached Context" (skill attached item chỉ phục vụ UI).
   */
  private static async buildSelectedSkillsSection(files: any[]): Promise<string> {
    const items = files.filter((f: any) => f.type === 'skill');
    if (items.length === 0) return '';

    const blocks = await Promise.all(
      items.map(async (f: any) => {
        try {
          const content = await readSkillContent(f.skillSlug || f.path);
          return content ? `### ${f.path}\n${content.trim()}\n` : '';
        } catch (e) {
          console.warn('[PromptBuilder] Failed to read skill content:', e);
          return '';
        }
      }),
    );
    const body = blocks.filter(Boolean).join('\n');
    if (!body) return '';

    return `\n\n## Skills\nThe user selected the following skills. Follow their instructions for this task.\n\n${body}`;
  }
}
