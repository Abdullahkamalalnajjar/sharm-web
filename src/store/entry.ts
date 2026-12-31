import { create } from 'zustand';

import type { AppRole } from '@/types';

// The logo screen that covers the page right after a sign-in, while the visitor's home (the customer site,
// the admin dashboard, ...) loads under it. Shown by the login page, drawn by <EntrySplash />.

/** How long the logo stays before it starts to leave, and how long leaving takes (EntrySplash.tsx). */
const SHOWN_MS = 1400;
export const LEAVE_MS = 1000;

interface EntryState {
  phase: 'idle' | 'showing' | 'leaving';
  /** Who signed in: picks the line under the logo. */
  role: AppRole | null;
  enter: (role: AppRole) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useEntry = create<EntryState>((set) => ({
  phase: 'idle',
  role: null,
  enter(role) {
    clearTimeout(timer);
    set({ phase: 'showing', role });
    timer = setTimeout(() => {
      set({ phase: 'leaving' });
      timer = setTimeout(() => set({ phase: 'idle', role: null }), LEAVE_MS);
    }, SHOWN_MS);
  },
}));
