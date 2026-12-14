import type { McpToolDefinition } from "../types/zen_module.types";
import { TOOL_REGISTRY } from "@/features/chat/tools/tool.registry";

const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const mutating = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const destructive = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };

const str = (description: string) => ({ type: "string", description });

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: TOOL_REGISTRY.readFile.id,
    title: "Read File",
    description: "Read a file of the project (path relative to project root), optionally a line range.",
    inputSchema: {
      type: "object",
      properties: {
        file_path: str("Path relative to project root"),
        start_line: { type: "integer", description: "1-based first line (optional)" },
        end_line: { type: "integer", description: "1-based last line (optional)" },
      },
      required: ["file_path"],
    },
    annotations: readOnly,
  },
  {
    name: TOOL_REGISTRY.writeToFile.id,
    title: "Write File",
    description: "Create or overwrite a project file with the full content.",
    inputSchema: {
      type: "object",
      properties: {
        file_path: str("Path relative to project root"),
        content: str("Full file content"),
      },
      required: ["file_path", "content"],
    },
    annotations: mutating,
  },
  {
    name: TOOL_REGISTRY.replaceInFile.id,
    title: "Replace In File",
    description: "Replace an exact snippet in a project file. old_content must match byte-for-byte.",
    inputSchema: {
      type: "object",
      properties: {
        file_path: str("Path relative to project root"),
        old_content: str("Exact original snippet"),
        new_content: str("Replacement snippet"),
      },
      required: ["file_path", "old_content", "new_content"],
    },
    annotations: mutating,
  },
  {
    name: TOOL_REGISTRY.listFiles.id,
    title: "List Files",
    description: "List files and folders under a project folder (with line counts).",
    inputSchema: {
      type: "object",
      properties: {
        folder_path: str("Folder relative to project root"),
        depth: {
          anyOf: [{ type: "integer" }, { type: "string", enum: ["max"] }],
          description: 'Levels deep, or "max" (optional)',
        },
      },
      required: ["folder_path"],
    },
    annotations: readOnly,
  },
  {
    name: TOOL_REGISTRY.findFiles.id,
    title: "Find Files",
    description: "Find project files by name or glob pattern.",
    inputSchema: {
      type: "object",
      properties: {
        file_name: str("File name or pattern"),
        folder_path: str("Limit search to this folder (optional)"),
      },
      required: ["file_name"],
    },
    annotations: readOnly,
  },
  {
    name: TOOL_REGISTRY.grep.id,
    title: "Grep",
    description: "Search text (case-insensitive regex) in one file or recursively in a folder.",
    inputSchema: {
      type: "object",
      properties: {
        search_term: str("Regex pattern"),
        file_path: str("Single file to search (or use folder_path)"),
        folder_path: str("Folder to search recursively (or use file_path)"),
      },
      required: ["search_term"],
    },
    annotations: readOnly,
  },
  {
    name: TOOL_REGISTRY.deleteFile.id,
    title: "Delete File",
    description: "Delete a project file.",
    inputSchema: {
      type: "object",
      properties: { file_path: str("Path relative to project root") },
      required: ["file_path"],
    },
    annotations: destructive,
  },
  {
    name: TOOL_REGISTRY.runCommand.id,
    title: "Run Command",
    description:
      "Run a shell command in the project (default: project root). Returns the output once the command finishes.",
    inputSchema: {
      type: "object",
      properties: {
        command: str("Shell command to execute"),
        folder_path: str("Working folder relative to project root (optional)"),
      },
      required: ["command"],
    },
    annotations: destructive,
  },
  {
    name: TOOL_REGISTRY.readSkill.id,
    title: "Read Skill",
    description: "Read the full instructions of one skill by its id.",
    inputSchema: {
      type: "object",
      properties: { skill_id: str("Skill id") },
      required: ["skill_id"],
    },
    annotations: readOnly,
  },
  {
    name: TOOL_REGISTRY.listAgents.id,
    title: "List Agents",
    description: "List the agents of the current workspace workflow.",
    inputSchema: { type: "object", properties: {} },
    annotations: readOnly,
  },
  {
    name: TOOL_REGISTRY.createAgent.id,
    title: "Create Agent",
    description:
      "Create an agent and open its Zen tab. agent_id must be unique snake_case. provider_id, model_id and account_id are optional but must be given together.",
    inputSchema: {
      type: "object",
      properties: {
        agent_id: str("Unique snake_case id"),
        agent_type: str("Agent type (e.g. executor, planner)"),
        agent_name: str("Display name"),
        provider_id: str("Provider id (optional)"),
        model_id: str("Model id (optional)"),
        account_id: str("Account id (optional)"),
        account_email: str("Account email (optional)"),
      },
      required: ["agent_id", "agent_type", "agent_name"],
    },
    annotations: mutating,
  },
  {
    name: TOOL_REGISTRY.sendMessage.id,
    title: "Send Message",
    description:
      "Send a message to an existing agent whose Zen tab is open. Create the agent first with create_agent.",
    inputSchema: {
      type: "object",
      properties: {
        agent_id: str("Target agent id"),
        message: str("Self-contained message"),
        delay_seconds: str("Optional: deliver after this many seconds (max 600)"),
      },
      required: ["agent_id", "message"],
    },
    annotations: mutating,
  },
  {
    name: TOOL_REGISTRY.deleteAgent.id,
    title: "Delete Agent",
    description: "Delete an agent and close its Zen tab. The orchestrator cannot be deleted.",
    inputSchema: {
      type: "object",
      properties: { agent_id: str("Agent id") },
      required: ["agent_id"],
    },
    annotations: destructive,
  },
];