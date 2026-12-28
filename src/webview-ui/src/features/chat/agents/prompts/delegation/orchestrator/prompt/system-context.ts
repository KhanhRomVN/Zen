import { ORCHESTRATOR_META } from "../../../../agent-metas";
import type { SystemInfo } from "../../../../../types/agent/prompt.types";

export const buildOrchestratorSystemContext = (info: SystemInfo): string => `# SYSTEM ENVIRONMENT
OS: ${info.os}, CWD: ${info.cwd}, Language: ${info.language}
## Limits
- The ${ORCHESTRATOR_META.id} has no file or command access. Any path you give a sub-agent must be relative to CWD: ${info.cwd}
- Use forward slashes (/) in every path you put in a message.
`;