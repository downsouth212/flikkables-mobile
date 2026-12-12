import { create } from 'zustand';

interface LockState {
  locked: boolean;
  setLocked: (locked: boolean) => void;
}

/** Not persisted on purpose: every cold start begins locked when App lock is on. */
export const useLockStore = create<LockState>()((set) => ({
  locked: true,
  setLocked: (locked) => set({ locked }),
}));
