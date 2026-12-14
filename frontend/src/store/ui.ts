import { create } from 'zustand';

export interface Toast { id: number; kind: 'success' | 'error' | 'info'; message: string }

interface UiState {
  toasts: Toast[];
  toast: (message: string, kind?: Toast['kind']) => void;
  dismiss: (id: number) => void;
  dark: boolean;
  toggleDark: () => void;
}

export const useUi = create<UiState>()((set) => ({
  toasts: [],
  toast: (message, kind = 'success') => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts, { id, kind, message }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  dark: typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  toggleDark: () =>
    set((s) => {
      const dark = !s.dark;
      document.documentElement.classList.toggle('dark', dark);
      try { localStorage.setItem('sg-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
      return { dark };
    }),
}));

export const toast = (message: string, kind: Toast['kind'] = 'success') => useUi.getState().toast(message, kind);
