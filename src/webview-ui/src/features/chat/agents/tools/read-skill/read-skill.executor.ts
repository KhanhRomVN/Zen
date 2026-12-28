/**
 * ------------------------------------------------------------------
 * Read Skill Executor
 * ------------------------------------------------------------------
 * Thực thi tool read_skill: lấy chi tiết và nội dung đầy đủ của một
 * skill theo skill_id và lưu kết quả cho UI.
 *
 * Main features:
 * - execute() : Fetch skill, lưu toolOutputs và trả kết quả cho agent
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Services ──
import { TOOL_TIMEOUT } from "../../../types/tool/tool-definition";
import { fetchSkillDetail } from "@/features/marketplace/marketplace.exports";

// ── Types ──
import {
  ExecutableToolAction,
  ExecutorContext,
  ExecutorOptions,
  ToolExecutor,
} from "../../../types/tool/executor.types";

// ─── Class ──────────────────────────────────────────────────────────────
/**
 * Executor cho tool read_skill — fetch chi tiết + nội dung markdown đầy đủ
 * của 1 skill theo skill_id từ mcp.directory (không phụ thuộc skill đã cài local,
 * vì skill cài từ leaderboard/search có thể chỉ có SkillSummary, thiếu content).
 */
export class ReadSkillExecutor implements ToolExecutor {
  async execute(
    action: ExecutableToolAction,
    context: ExecutorContext,
    _options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { setToolOutputs } = context;
    const skillId = action.params.skill_id || "";
    const actionId = action.actionId;

    if (action.params._validationError) {
      const errMsg = action.params._validationError;
      setToolOutputs((prev) => ({
        ...prev,
        [actionId]: { output: `Error - ${errMsg}`, isError: true },
      }));
      return `[read_skill for '${skillId}'] Result: Error - ${errMsg}`;
    }

    try {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const detail = await Promise.race([
        fetchSkillDetail(skillId),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Timed out reading skill "${skillId}"`)), TOOL_TIMEOUT.agent);
        }),
      ]).finally(() => clearTimeout(timer));
      const output = [
        `Name: ${detail.name}`,
        `Description: ${detail.description}`,
        `Author: ${detail.author || "unknown"}`,
        `Views: ${detail.views ?? 0}`,
        `Installs: ${detail.installs ?? 0}`,
        "",
        detail.content || "",
      ].join("\n");

      setToolOutputs((prev) => ({
        ...prev,
        [actionId]: { output, isError: false },
      }));

      return `[read_skill for '${skillId}'] Result:\n${output}`;
    } catch (err: any) {
      const errMsg = err?.message || `Failed to read skill "${skillId}"`;
      setToolOutputs((prev) => ({
        ...prev,
        [actionId]: { output: `Error - ${errMsg}`, isError: true },
      }));
      return `[read_skill for '${skillId}'] Result: Error - ${errMsg}`;
    }
  }
}