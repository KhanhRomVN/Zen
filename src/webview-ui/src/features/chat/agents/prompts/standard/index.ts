import { User } from "lucide-react";
import { buildPromptForMode } from "./code";

export default {
  id: "standard",
  name: "Standard",
  shortDesc: "One agent handles the whole task",
  color: "#4fc1ff",
  icon: User,
  order: 0,
  entryAgentId: "code",
  agents: {
    code: {
      id: "code",
      name: "Code",
      isOrchestrator: true,
      color: "#4fc1ff",
      buildPrompt: (config: any) =>
        buildPromptForMode(config, config.mode ?? "balanced"),
    },
  },
};
