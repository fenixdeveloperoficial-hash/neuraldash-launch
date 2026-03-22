'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useQuery }   from '@tanstack/react-query';
import { motion }     from 'framer-motion';
import { useState }   from 'react';
import ReactGridLayout, { type Layout } from 'react-grid-layout';
import { WidgetRenderer }    from '@/components/widgets/WidgetRenderer';
import { MemoizedWidget }    from '@/components/performance/LazyWidget';
import { dashboardsApi }     from '@/lib/api';
import { Hexagon, Maximize2 } from 'lucide-react';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

const THEME_PARAMS: Record<string, Record<string, string>> = {
  dark: {
    '--nd-bg':      '#07070E',
    '--nd-panel':   '#0F0F1A',
    '--nd-border':  '#1E1E35',
    '--nd-text':    '#EAEAF0',
    '--nd-muted':   '#6B7280',
    '--nd-primary': '#7B3FF2',
  },
  light: {
    '--nd-bg':      '#F4F4F8',
    '--nd-panel':   '#FFFFFF',
    '--nd-border':  '#E2E2EE',
    '--nd-text':    '#0F0F1A',
    '--nd-muted':   '#6B7280',
    '--nd-primary': '#6B2FE2',
  },
  transparent: {
    '--nd-bg':      'transparent',
    '--nd-panel':   'rgba(255,255,255,0.05)',
    '--nd-border':  'rgba(255,255,255,0.1)',
    '--nd-text':    '#EAEAF0',
    '--nd-muted':   '#9CA3AF',
    '--nd-primary': '#7B3FF2',
  },
};

export default function EmbedPage() {
  const { token }     = useParams<{ token: string }>();
  const searchParams  = useSearchParams();
  const [fullscreen, setFullscreen] = useState(false);

  // Query params customization
  const themeParam    = searchParams.get('theme') ?? 'dark';
  const hideHeader    = searchParams.get('hideHeader') === 'true';
  const hideFooter    = searchParams.get('hideFooter') === 'true';
  const primaryColor  = searchParams.get('primary') ?? null;
  const bgColor       = searchParams.get('bg') ?? null;
  const zoom          = parseFloat(searchParams.get('zoom') ?? '1');
  const widgetFilter  = searchParams.get('widgets')?.split(',') ?? null;

  const themeVars = {
    ...(THEME_PARAMS[themeParam] ?? THEME_PARAMS.dark),
    ...(primaryColor ? { '--nd-primary': `#${primaryColor}` } : {}),
    ...(bgColor      ? { '--nd-bg':      `#${bgColor}`      } : {}),
  };

  const { data: dashboard, isLoading, isError } = useQuery({
    queryKey: ['embed', token],
    queryFn:  () => dashboardsApi.getPublic(token),
    enabled:  !!token,
    staleTime: 1000 * 60 * 5,
    retry:    1,
  });

  // Apply CSS vars
  const cssVarStyle = Object.entries(themeVars)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');

  if (isLoading) {
    return (
      <div
        style={{ style: cssVarStyle, background: 'var(--nd-bg)', height: '100vh' } as React.CSSProperties}
        className="flex items-center justify-center"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
          className="w-8 h-8 rounded-full border-2 border-t-transparent"
          style={{ borderColor: 'var(--nd-primary)' }}
        />
      </div>
    );
  }

  if (isError || !dashboard) {
    return (
      <div
        className="flex items-center justify-center h-screen text-center px-8"
        style={{ background: 'var(--nd-bg)' } as React.CSSProperties}
      >
        <div>
          <p className="text-3xl mb-3">🔒</p>
          <p className="font-semibold text-sm" style={{ color: 'var(--nd-text)' }}>
            Dashboard unavailable
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--nd-muted)' }}>
            This dashboard may no longer be public.
          </p>
        </div>
      </div>
    );
  }

  const widgets = (dashboard.widgets ?? []).filter((w) =>
    widgetFilter ? widgetFilter.includes(w.id) : true
  );

  const layout: Layout[] = widgets.map((w) => ({
    i: w.id,
    x: w.position.x,
    y: w.position.y,
    w: w.position.w,
    h: w.position.h,
    static: true,
  }));

  return (
    <div
      className="flex flex-col"
      style={{ ...Object.fromEntries(Object.entries(themeVars)), background: 'var(--nd-bg)', minHeight: '100vh' } as React.CSSProperties}
    >
      {/* Header */}
      {!hideHeader && (
        <header
          className="flex items-center justify-between px-4 py-2"
          style={{ borderBottom: '1px solid var(--nd-border)', background: 'var(--nd-panel)' }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--nd-primary)' }}
            >
              <Hexagon size={12} color="white" strokeWidth={2.5} />
            </div>
            <span className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>
              {dashboard.name}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="nd-badge nd-badge-success text-xs">Live</span>
            <button
              onClick={() => setFullscreen(!fullscreen)}
              className="nd-btn-ghost p-1.5"
              title="Toggle fullscreen"
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </header>
      )}

      {/* Canvas */}
      <div className="flex-1 overflow-auto p-4" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
        <ReactGridLayout
          width={1160}
          layout={layout}
          cols={24}
          rowHeight={40}
          margin={[10, 10]}
          containerPadding={[0, 0]}
          isDraggable={false}
          isResizable={false}
          compactType={null}
        >
          {widgets.map((widget) => (
            <div key={widget.id}>
              <MemoizedWidget
                widget={widget}
                isSelected={false}
                onClick={() => {}}
              >
                <WidgetRenderer widget={widget} />
              </MemoizedWidget>
            </div>
          ))}
        </ReactGridLayout>
      </div>

      {/* Footer */}
      {!hideFooter && (
        <footer className="text-center py-3">
          <a
            href="https://neuraldash.io"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs transition-opacity hover:opacity-70"
            style={{ color: 'var(--nd-muted)' }}
          >
            Powered by{' '}
            <span style={{ color: 'var(--nd-primary)' }}>NeuralDash Studio</span>
          </a>
        </footer>
      )}
    </div>
  );
}
