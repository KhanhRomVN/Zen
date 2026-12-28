import { ORCHESTRATOR_META } from "./orchestrator/meta";
import { PLANNER_META } from "./planner/meta";
import { EXECUTOR_META } from "./executor/meta";
import { REVIEWER_META } from "./reviewer/meta";
import { RUNNER_META } from "./runner/meta";

export default [
  ORCHESTRATOR_META,
  PLANNER_META,
  EXECUTOR_META,
  REVIEWER_META,
  RUNNER_META,
] as const;
