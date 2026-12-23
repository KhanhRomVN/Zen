import { create } from "zustand";

interface PendingDeleteAgent {
  agentId: string;
  name: string;
  decide: (allow: boolean) => void;
}

interface DeleteAgentConfirmStore {
  pending: PendingDeleteAgent[];
  ask: (agentId: string, name: string) => Promise<boolean>;
}

export const useDeleteAgentConfirmStore = create<DeleteAgentConfirmStore>((set, get) => ({
  pending: [],
  ask: (agentId, name) =>
    new Promise<boolean>((resolve) => {
      get().pending.find((p) => p.agentId === agentId)?.decide(false);
      const decide = (allow: boolean) => {
        set((state) => ({ pending: state.pending.filter((p) => p.decide !== decide) }));
        resolve(allow);
      };
      set((state) => ({ pending: [...state.pending, { agentId, name, decide }] }));
    }),
}));