import { create } from 'zustand';

export type Theme = 'dark' | 'light';

const readTheme = (): Theme => {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem('slicecraft-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
};

const applyTheme = (theme: Theme) => {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.style.colorScheme = theme;
};

interface UiState {
  theme: Theme;
  cartOpen: boolean;
  cartPulse: number;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setCartOpen: (open: boolean) => void;
  pulseCart: () => void;
}

export const useUi = create<UiState>((set, get) => ({
  theme: readTheme(),
  cartOpen: false,
  cartPulse: 0,
  setTheme: (theme) => {
    applyTheme(theme);
    window.localStorage.setItem('slicecraft-theme', theme);
    set({ theme });
  },
  toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
  setCartOpen: (cartOpen) => set({ cartOpen }),
  pulseCart: () => set((state) => ({ cartPulse: state.cartPulse + 1 })),
}));

export const initTheme = () => applyTheme(readTheme());
