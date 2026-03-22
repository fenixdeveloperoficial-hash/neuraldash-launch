// ─── stores/themeStore.ts ────────────────────────────────────────────────────
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ThemeConfig } from '@neuraldash/types';

interface ThemeState {
  theme: ThemeConfig;
  mode: 'dark' | 'light';
  setThemeValue: (key: keyof ThemeConfig, value: string) => void;
  resetTheme: () => void;
  toggleMode: () => void;
}

const DEFAULT_DARK: ThemeConfig = {
  primary:      '#7B3FF2',
  secondary:    '#00E5FF',
  accent:       '#FF2E88',
  background:   '#07070E',
  panel:        '#0F0F1A',
  text:         '#EAEAF0',
  textMuted:    '#6B7280',
  borderColor:  '#1E1E35',
  fontFamily:   'DM Sans',
  borderRadius: 'md',
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: DEFAULT_DARK,
      mode: 'dark',
      setThemeValue: (key, value) =>
        set((s) => ({ theme: { ...s.theme, [key]: value } })),
      resetTheme: () => set({ theme: DEFAULT_DARK }),
      toggleMode: () => {
        const next = get().mode === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        set({ mode: next });
      },
    }),
    { name: 'nd-theme' }
  )
);
