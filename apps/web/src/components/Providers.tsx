'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useEffect, useRef } from 'react';
import { useThemeStore }        from '@/stores/themeStore';
import { UpgradeModalProvider } from '@/components/plan/PlanUI';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime:            1000 * 60 * 5,
      retry:                1,
      refetchOnWindowFocus: false,
    },
  },
});

// ─── Maps ThemeConfig keys to CSS custom property names ───────────────────────
const CSS_VAR_MAP: Record<string, string> = {
  primary:     '--nd-primary',
  secondary:   '--nd-secondary',
  accent:      '--nd-accent',
  background:  '--nd-bg',
  panel:       '--nd-panel',
  text:        '--nd-text',
  textMuted:   '--nd-muted',
  borderColor: '--nd-border',   // was missing — broke custom border colors
};

function ThemeApplicator() {
  const theme       = useThemeStore((s) => s.theme);
  const mode        = useThemeStore((s) => s.mode);
  const initialized = useRef(false);

  // ── Apply data-theme attribute ──────────────────────────────────────────────
  // Run on every mode change AND on first mount so a persisted "light" session
  // is correctly restored even though layout.tsx hard-codes data-theme="dark".
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode);
    initialized.current = true;
  }, [mode]);

  // ── Apply custom colour overrides from the theme store ──────────────────────
  // These are per-user overrides stored in localStorage.  They are layered on
  // top of whatever the [data-theme="…"] CSS block provides.
  useEffect(() => {
    const root = document.documentElement;
    Object.entries(theme).forEach(([key, val]) => {
      const cssVar = CSS_VAR_MAP[key];
      if (cssVar && typeof val === 'string' && val.startsWith('#')) {
        root.style.setProperty(cssVar, val);
      }
    });
  }, [theme]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeApplicator />
      <UpgradeModalProvider>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 3500,
            style: {
              background:   'var(--nd-panel)',
              color:        'var(--nd-text)',
              border:       '1px solid var(--nd-border)',
              borderRadius: 'var(--nd-radius-sm)',
              fontSize:     '13px',
            },
          }}
        />
      </UpgradeModalProvider>
    </QueryClientProvider>
  );
}
