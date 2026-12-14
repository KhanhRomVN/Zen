import { extensionService } from "@/shared/platform/extension.service";

const REQUEST_TIMEOUT_MS = 10000;

/** Trạng thái tạm của skill marketplace theo workspace. */
export interface SkillWorkspaceState {
  toggles: Record<string, boolean>;
  /** `icon` là tên icon lucide (vd "Folder", "Star") — optional cho state cũ. */
  groups: Array<{
    name: string;
    slugs: string[];
    icon?: string;
    color?: string;
    description?: string;
  }>;
  collapsedGroups: Record<string, boolean>;
}

export const DEFAULT_SKILL_WORKSPACE_STATE: SkillWorkspaceState = {
  toggles: {},
  groups: [],
  collapsedGroups: {},
};

/** Đọc trạng thái skill workspace hiện tại từ extension host. */
export async function loadSkillWorkspaceState(): Promise<SkillWorkspaceState> {
  const { data } = await extensionService.request(
    "loadSkillWorkspaceState",
    {},
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
  if (!data || typeof data !== "object") {
    return DEFAULT_SKILL_WORKSPACE_STATE;
  }
  const stored = data as Partial<SkillWorkspaceState>;
  return {
    toggles: stored.toggles ?? {},
    groups: Array.isArray(stored.groups) ? stored.groups : [],
    collapsedGroups: stored.collapsedGroups ?? {},
  };
}

/** Ghi đè toàn bộ trạng thái skill workspace. */
export async function saveSkillWorkspaceState(
  state: SkillWorkspaceState,
): Promise<void> {
  await extensionService.request(
    "saveSkillWorkspaceState",
    { state },
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
}