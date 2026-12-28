export const ORCHESTRATOR_META = {
  id: "orchestrator" as const,
  name: "Orchestrator",
  isOrchestrator: true,
  color: "#A78BFA",
  skipSkills: true,
  tools: [
    "conversation_title",
    "list_agents",
    "create_agent",
    "delete_agent",
    "send_message",
  ],
};
