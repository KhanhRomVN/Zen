import type { SystemInfo } from "../types";

export const buildOrchestratorSystemContext = (info: SystemInfo): string => `# SYSTEM ENVIRONMENT
OS: ${info.os}, CWD: ${info.cwd}, Language: ${info.language}
## Limits
- The orchestrator has no file or command access. Any path you give a sub-agent must be relative to CWD: ${info.cwd}
- Use forward slashes (/) in every path you put in a message.
`;