/**
 * ------------------------------------------------------------------
 * Prompt Service
 * ------------------------------------------------------------------
 * Ghép prompt và dựng message của user.
 *
 * Main functions:
 * - PromptBuilder
 * - buildUserMessage
 * ------------------------------------------------------------------
 */

import { DEFAULT_TOOL_FORMAT } from "@/shared/types/tool-format";
import type { ToolFormat } from "@/shared/types/tool-format";
import { combinePromptsForMode, buildAgentPrompt, isWorkflowAgentId, AGENT_REGISTRY, formatSkillsSection, ORCHESTRATOR_AGENT } from "../../../agents/agent.registry";
import { wrapUserMessage } from "../../../utils/user-message.util";
import type { McpEndpointInfo, SystemPromptMode, PromptLengthMode } from "../../../agents/agent.registry";
import { ProviderConnectionTypeStore } from "../../../stores/provider_connection_type.store";
import { getActiveMcpToolNames } from "../../../mcp/mcp-tool-sets";
import { extensionService } from "@/shared/platform/extension.service";
import { listInstalledSkills, readSkillContent } from "@/features/marketplace/marketplace.exports";
import { countTokens } from "@/shared/utils/tokenizer.util";
import { useWorkflowStore } from "../../../stores/workflow.store";
import type { Message } from "../../../types/chat/message.types";
import { getMcpProjectId } from "../../../utils/mcp-project-id.util";

interface PromptBuilderOptions {
  content: string;
  isReq1: boolean;
  skipFirstRequestLogic: boolean;
  aiLanguage: string;
  treeView: string;
  files?: any[];
  systemPromptMode?: SystemPromptMode;
  promptLengthMode?: PromptLengthMode;
  providerId?: string;
  toolFormat?: ToolFormat;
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
      providerId,
      toolFormat,
      workflowAgentId,
      mcpEndpoint,
      projectId,
    } = options;

    const isMcpProvider = ProviderConnectionTypeStore.get(providerId) === "mcp";
    const mcp = isMcpProvider
      ? {
          connectionType: "mcp",
          mcpToolNames: getActiveMcpToolNames(),
          mcpEndpoint,
          projectId,
        }
      : undefined;

    let systemPrompt = "";
    let attachedContextStr = "";

    // Build system prompt for first request
    if (isReq1) {
      systemPrompt = await this.buildSystemPrompt(
        aiLanguage,
        systemPromptMode,
        promptLengthMode,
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
      trimmedContent.startsWith("Output:") ||
      trimmedContent.startsWith("<agent-message") ||
      /^\[.+?\] Result:/.test(trimmedContent); // Match any tool result format: [tool_name ...] Result:
    const fullContent =
      skipFirstRequestLogic || isToolResult
        ? content
        : wrapUserMessage(content);

    const promptPayload = isReq1
      ? `${systemPrompt}${attachedContextStr}\n\n${fullContent}`
      : `${attachedContextStr}\n\n${fullContent}`;

    return promptPayload.trim();
  }

  private static async buildSystemPrompt(
    aiLanguage: string,
    systemPromptMode?: SystemPromptMode,
    promptLengthMode?: PromptLengthMode,
    toolFormat?: ToolFormat,
    workflowAgentId?: string | null,
    mcp?: {
      connectionType: string;
      mcpToolNames: string[];
      mcpEndpoint?: McpEndpointInfo;
      projectId?: string;
    },
  ): Promise<string> {
    let systemInfo = {
      os: "Unknown OS",
      ide: "Zen IDE",
      shell: "unknown",
      homeDir: "~",
      cwd: ".",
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
      console.warn("[PromptBuilder] Failed to fetch system info:", e);
    }

    const effectiveLang = aiLanguage;

    if (workflowAgentId && isWorkflowAgentId(workflowAgentId)) {
      const agentPrompt = buildAgentPrompt(workflowAgentId, {
        language: effectiveLang,
        systemInfo: systemInfo as any,
        // ASSUMED: agent trong workflow luôn cần đủ role prompt, không theo thiết đặt độ dài toàn cục
        promptLengthMode: "long",
        toolFormat: toolFormat ?? DEFAULT_TOOL_FORMAT,
        mode: systemPromptMode || "balanced",
      });
      if (!agentPrompt || AGENT_REGISTRY[workflowAgentId].skipSkills)
        return agentPrompt;
      return `${agentPrompt}${await this.buildSkillsSection(systemInfo.homeDir)}`;
    }

    if (promptLengthMode === "none") return "";

    const mode: SystemPromptMode = systemPromptMode || "balanced";

    // Use combinePromptsForMode to support simple/medium/promax modes.
    // systemInfo cast to any to satisfy PromptModeConfig shape (SystemInfo compatible).
    const systemPrompt = combinePromptsForMode(
      {
        language: effectiveLang,
        systemInfo: systemInfo as any,
        promptLengthMode: promptLengthMode || "long",
        toolFormat: toolFormat ?? DEFAULT_TOOL_FORMAT,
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
      if (skills.length === 0) return "";

      const lines = skills.map((s) => {
        const desc = (s.description || "").replace(/\s+/g, " ").trim();
        const shortDesc = desc.length > 200 ? `${desc.slice(0, 200)}…` : desc;
        return `- **${s.name}** (skill_id: ${s.slug}): ${shortDesc}`;
      });

      return formatSkillsSection(lines);
    } catch (e) {
      console.warn("[PromptBuilder] Failed to load installed skills:", e);
      return "";
    }
  }

  private static async buildAttachedContext(files: any[]): Promise<string> {
    const attachedItems = files.filter(
      (f: any) =>
        f.id?.startsWith("attached-") ||
        f.id?.startsWith("terminal-") ||
        f.id?.startsWith("snippet-") || // 🚀 NEW: Support text snippets
        f.id?.startsWith("external-"), // 🚀 NEW: Support external files
    );

    if (attachedItems.length === 0) return "";

    let attachedContextStr = "\n\n## Attached Context\n";

    const fileItems = attachedItems.filter((f: any) => f.type === "file");
    const terminalItems = attachedItems.filter(
      (f: any) => f.type === "terminal",
    );
    const snippetItems = attachedItems.filter(
      (f: any) => f.type === "text-snippet",
    ); // 🚀 NEW
    const externalItems = attachedItems.filter(
      (f: any) => f.type === "external",
    ); // 🚀 NEW

    if (fileItems.length > 0) {
      attachedContextStr += "\n### Files\n";
      fileItems.forEach((f: any) => {
        attachedContextStr += `- ${f.path}\n`;
      });
    }

    if (terminalItems.length > 0) {
      attachedContextStr += "\n### Terminals\n";
      terminalItems.forEach((f: any) => {
        attachedContextStr += `- terminal_id: ${f.path}\n`;
      });
    }

    // 🚀 NEW: Handle text snippets
    if (snippetItems.length > 0) {
      attachedContextStr += "\n### Text Snippets\n";
      snippetItems.forEach((f: any, index: number) => {
        attachedContextStr += `#### Snippet[${index + 1}] (${f.lineCount || 0} lines)\n\`\`\`\n${f.content || ""}\n\`\`\`\n`;
      });
    }

    // 🚀 NEW: Handle external files
    if (externalItems.length > 0) {
      attachedContextStr += "\n### External Files\n";
      externalItems.forEach((f: any) => {
        attachedContextStr += `#### ${f.path}\n\`\`\`\n${f.content || ""}\n\`\`\`\n`;
      });
    }

    return attachedContextStr;
  }

  /**
   * Nội dung SKILL.md của các skill người dùng chọn — nhúng thẳng vào prompt,
   * không thuộc "Attached Context" (skill attached item chỉ phục vụ UI).
   */
  private static async buildSelectedSkillsSection(
    files: any[],
  ): Promise<string> {
    const items = files.filter((f: any) => f.type === "skill");
    if (items.length === 0) return "";

    const blocks = await Promise.all(
      items.map(async (f: any) => {
        try {
          const content = await readSkillContent(f.skillSlug || f.path);
          return content ? `### ${f.path}\n${content.trim()}\n` : "";
        } catch (e) {
          console.warn("[PromptBuilder] Failed to read skill content:", e);
          return "";
        }
      }),
    );
    const body = blocks.filter(Boolean).join("\n");
    if (!body) return "";

    return `\n\n## Skills\nThe user selected the following skills. Follow their instructions for this task.\n\n${body}`;
  }
}

type PromptArgs = Parameters<typeof PromptBuilder.buildPrompt>[0];

interface BuildUserMessageParams {
  content: string;
  files?: any[];
  isReq1: boolean;
  skipFirstRequestLogic?: boolean;
  actionIds?: string[];
  uiHidden?: boolean;
  folderPath: string | null;
  providerId: PromptArgs["providerId"];
  toolFormat: ToolFormat;
  workflowAgentId: string | null;
  aiLanguage: PromptArgs["aiLanguage"];
  treeView: PromptArgs["treeView"];
  systemPromptMode: NonNullable<PromptArgs["systemPromptMode"]>;
  promptLengthMode: PromptArgs["promptLengthMode"];
  backendConversationId: string;
}

export const buildUserMessage = async ({
  content,
  files,
  isReq1,
  skipFirstRequestLogic,
  actionIds,
  uiHidden,
  folderPath,
  providerId,
  toolFormat,
  workflowAgentId,
  aiLanguage,
  treeView,
  systemPromptMode,
  promptLengthMode,
  backendConversationId,
}: BuildUserMessageParams): Promise<Message> => {
  const workflowStore = useWorkflowStore.getState();
  if (workflowAgentId === ORCHESTRATOR_AGENT.id) {
    workflowStore.setOrchestratorStyleCode(systemPromptMode);
  }
  const effectiveStyleCode =
    workflowAgentId && workflowAgentId !== ORCHESTRATOR_AGENT.id
      ? (workflowStore.orchestratorStyleCode ?? systemPromptMode)
      : systemPromptMode;

  const promptPayload = await PromptBuilder.buildPrompt({
    content,
    isReq1,
    skipFirstRequestLogic: skipFirstRequestLogic || false,
    aiLanguage,
    treeView,
    files,
    systemPromptMode: effectiveStyleCode,
    promptLengthMode,
    providerId,
    toolFormat,
    workflowAgentId,
    projectId: folderPath ? getMcpProjectId(folderPath) : undefined,
  });

  return {
    id: `msg-${Date.now()}-${skipFirstRequestLogic ? "tool" : "user"}`,
    role: "user",
    content: promptPayload,
    timestamp: Date.now(),
    token_usage: countTokens(promptPayload),
    actionIds,
    uiHidden,
    conversationId: backendConversationId || undefined,
    // Store uploaded files and attached items with the message
    uploadedFiles: files
      ?.filter((f: any) => f.type?.startsWith("image/") || f.file_id)
      .map((f: any) => ({
        id: f.id,
        name: f.name,
        size: f.size,
        type: f.type,
        content: f.content,
        file_id: f.file_id,
      })),
    attachedItems: files
      ?.filter(
        (f: any) =>
          f.type === "file" ||
          f.type === "external" ||
          f.type === "text-snippet",
      )
      .map((f: any) => ({
        id: f.id,
        path: f.path,
        type: f.type,
        content: f.content,
        lineCount: f.lineCount,
      })),
  };
};
