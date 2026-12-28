declare const require: {
  context(
    dir: string,
    deep: boolean,
    filter: RegExp,
  ): { keys(): string[]; (key: string): any };
};

export interface AgentMeta {
  id: string;
  name?: string;
  tools?: readonly string[];
  isOrchestrator?: boolean;
}

// Metadata only: importing prompts here would create a cycle with TOOL_REGISTRY
const metaModules = require.context("./prompts", true, /^\.\/[^/]+\/metas\.ts$/);

export const AGENT_METAS: AgentMeta[] = metaModules
  .keys()
  .flatMap((key) => metaModules(key).default);

export const SUB_AGENT_IDS: string[] = AGENT_METAS.filter(
  (meta) => !meta.isOrchestrator,
).map((meta) => meta.id);

// The orchestrator of the first multi-agent workflow
export const ORCHESTRATOR_META = metaModules
  .keys()
  .map((key): AgentMeta[] => metaModules(key).default)
  .find((metas) => metas.length > 1)!
  .find((meta) => meta.isOrchestrator)!;
