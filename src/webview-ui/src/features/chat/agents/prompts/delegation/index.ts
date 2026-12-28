import { Users } from "lucide-react";
import { ORCHESTRATOR_META } from "./orchestrator/meta";
import { buildOrchestratorPrompt } from "./orchestrator";
import { PLANNER_META } from "./planner/meta";
import { buildPlannerPrompt } from "./planner";
import { EXECUTOR_META } from "./executor/meta";
import { buildExecutorPrompt } from "./executor";
import { REVIEWER_META } from "./reviewer/meta";
import { buildReviewerPrompt } from "./reviewer";
import { RUNNER_META } from "./runner/meta";
import { buildRunnerPrompt } from "./runner";

const entryMeta = [
  ORCHESTRATOR_META,
  PLANNER_META,
  EXECUTOR_META,
  REVIEWER_META,
  RUNNER_META,
].find((meta) => "isOrchestrator" in meta && meta.isOrchestrator)!;

export default {
  id: "delegation",
  name: "Delegation",
  shortDesc: "Orchestrator coordinates specialized agents",
  color: "#c084fc",
  icon: Users,
  order: 1,
  entryAgentId: entryMeta.id,
  agents: {
    [ORCHESTRATOR_META.id]: {
      ...ORCHESTRATOR_META,
      buildPrompt: buildOrchestratorPrompt,
    },
    [PLANNER_META.id]: { ...PLANNER_META, buildPrompt: buildPlannerPrompt },
    [EXECUTOR_META.id]: { ...EXECUTOR_META, buildPrompt: buildExecutorPrompt },
    [REVIEWER_META.id]: { ...REVIEWER_META, buildPrompt: buildReviewerPrompt },
    [RUNNER_META.id]: { ...RUNNER_META, buildPrompt: buildRunnerPrompt },
  },
} as const;
