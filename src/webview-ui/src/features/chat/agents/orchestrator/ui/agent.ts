import type { WorkflowAgent } from '../../../types/agent/agents.types';
import { ORCHESTRATOR_COLOR } from './color';

export const ORCHESTRATOR_AGENT: WorkflowAgent = {
  id: 'orchestrator',
  name: 'Orchestrator',
  title: 'Team coordinator',
  type: 'orchestrator',
  color: ORCHESTRATOR_COLOR,
};
