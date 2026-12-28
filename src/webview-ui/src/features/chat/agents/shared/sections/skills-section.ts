export const formatSkillsSection = (lines: string[]): string =>
  `\n\n## Available Skills\nInstalled skills you can use. When a task matches a skill's description, call read_skill with its skill_id to load the full instructions before acting.\n${lines.join("\n")}`;
