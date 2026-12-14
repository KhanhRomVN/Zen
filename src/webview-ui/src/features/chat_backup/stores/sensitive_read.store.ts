import { create } from "zustand";

interface PendingRead {
  filePath: string;
  decide: (allow: boolean, forSession?: boolean) => void;
}

interface SensitiveReadStore {
  pending: Record<string, PendingRead>;
  sessionAllowed: string[];
  ask: (actionId: string, filePath: string) => Promise<boolean>;
}

export const useSensitiveReadStore = create<SensitiveReadStore>((set, get) => ({
  pending: {},
  sessionAllowed: [],
  ask: (actionId, filePath) =>
    new Promise<boolean>((resolve) => {
      if (get().sessionAllowed.includes(filePath)) {
        resolve(true);
        return;
      }
      const decide = (allow: boolean, forSession = false) => {
        set((state) => {
          const next = { ...state.pending };
          delete next[actionId];
          return {
            pending: next,
            sessionAllowed:
              allow && forSession
                ? [...state.sessionAllowed, filePath]
                : state.sessionAllowed,
          };
        });
        resolve(allow);
      };
      set((state) => ({
        pending: { ...state.pending, [actionId]: { filePath, decide } },
      }));
    }),
}));