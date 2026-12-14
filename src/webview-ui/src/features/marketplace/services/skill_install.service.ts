/**
 * ------------------------------------------------------------------
 * Skill Install Service
 * ------------------------------------------------------------------
 * Giao tiếp với extension host để quản lý danh sách skill đã cài.
 * Dữ liệu được lưu file JSON trong `~/.khanhromvn-zen/skills/`.
 *
 * API:
 * - listInstalledSkills() : đọc toàn bộ skill đã cài
 * - installSkill(skill)   : lưu 1 skill vào đĩa
 * - uninstallSkill(slug)  : xoá skill khỏi đĩa
 * ------------------------------------------------------------------
 */

import type { SkillSummary, SkillDetail } from "../types/skill.types";
import { extensionService } from "@/shared/platform/extension.service";

const REQUEST_TIMEOUT_MS = 10000;
const INSTALL_TIMEOUT_MS = 120000;

/** Kiểu dữ liệu skill đã cài — union giữa summary và detail. */
export type InstalledSkill = SkillSummary | SkillDetail;

/** Đọc toàn bộ skill đã cài từ extension host. */
export async function listInstalledSkills(): Promise<InstalledSkill[]> {
  const { data } = await extensionService.request(
    "listInstalledSkills",
    {},
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
  return Array.isArray(data) ? (data as InstalledSkill[]) : [];
}

/** Lưu 1 skill vào thư mục skills/. */
export async function installSkill(
  skill: SkillSummary | SkillDetail,
): Promise<void> {
  await extensionService.request(
    "installSkill",
    { skill: { ...skill } },
    { timeoutMs: INSTALL_TIMEOUT_MS },
  );
}

/** Xoá skill khỏi thư mục skills/ theo slug. */
export async function uninstallSkill(slug: string): Promise<void> {
  await extensionService.request(
    "uninstallSkill",
    { slug },
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
}

/** Đọc nội dung SKILL.md của skill đã cài; null nếu chưa cài / không có file. */
export async function readSkillContent(slug: string): Promise<string | null> {
  const { data } = await extensionService.request(
    "readSkillContent",
    { slug },
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
  return typeof data === "string" ? data : null;
}