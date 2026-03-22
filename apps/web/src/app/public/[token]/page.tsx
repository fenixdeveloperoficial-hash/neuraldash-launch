'use client';

import { useParams }  from 'next/navigation';
import { useQuery }   from '@tanstack/react-query';
import { motion }     from 'framer-motion';
import { Hexagon, Lock } from 'lucide-react';
import ReactGridLayout, { type Layout } from 'react-grid-layout';
import { WidgetRenderer }           from '@/components/widgets/WidgetRenderer';
import { MobileDashboardViewer }    from '@/components/mobile/MobileDashboardViewer';
import { dashboardsApi }            from '@/lib/api';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

export default function PublicDashboardPage() {
  const { token } = useParams<{ token: string }>();

  const { data: dashboard, isLoading, isError } = useQuery({
    queryKey: ['public-dashboard', token],
    queryFn:  () => dashboardsApi.getPublic(token),
    enabled:  !!token,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--nd-bg)' }}>
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
          className="w-10 h-10 rounded-full border-2 border-t-transparent"
          style={{ borderColor: 'var(--nd-primary)' }}
        />
      </div>
    );
  }

  if (isError || !dashboard) {
    return (
      <div className="min-h-screen flex items-center justify-center flex-col gap-4" style={{ background: 'var(--nd-bg)' }}>
        <Lock size={40} style={{ color: 'var(--nd-muted)' }} />
        <h1 className="font-display font-bold text-xl" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
          Dashboard not found
        </h1>
        <p className="text-sm" style={{ color: 'var(--nd-muted)' }}>
          This link may have expired or the dashboard is no longer public.
        </p>
      </div>
    );
  }

  const layout: Layout[] = (dashboard.widgets ?? []).map((w) => ({
    i: w.id, x: w.position.x, y: w.position.y, w: w.position.w, h: w.position.h,
  }));

  return (
    <div className="min-h-screen nd-canvas-dots" style={{ background: 'var(--nd-bg)' }}>
      {/* Sticky header */}
      <header
        className="sticky top-0 z-10 flex items-center justify-between px-6 py-3"
        style={{ background: 'var(--nd-panel)', borderBottom: '1px solid var(--nd-border)', backdropFilter: 'blur(12px)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--nd-primary)' }}>
            <Hexagon size={14} color="white" strokeWidth={2.5} />
          </div>
          <span className="font-display font-bold text-sm" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
            NeuralDash Studio
          </span>
          <span style={{ color: 'var(--nd-border)' }}>·</span>
          <span className="text-sm font-semibold truncate max-w-[180px]" style={{ color: 'var(--nd-text)' }}>
            {dashboard.name}
          </span>
        </div>
        <span className="nd-badge nd-badge-success text-xs">View only</span>
      </header>

      {/* ─── Mobile view (< md breakpoint) — pinch-zoom canvas ─────────────── */}
      <div className="block md:hidden h-[calc(100vh-56px)]">
        <MobileDashboardViewer dashboard={dashboard} readOnly />
      </div>

      {/* ─── Desktop view (≥ md) — standard grid layout ──────────────────── */}
      <div className="hidden md:block p-6">
        <ReactGridLayout
          width={1200}
          layout={layout}
          cols={24}
          rowHeight={40}
          margin={[12, 12]}
          containerPadding={[0, 0]}
          compactType={null}
          isDraggable={false}
          isResizable={false}
          static
        >
          {(dashboard.widgets ?? []).map((widget) => (
            <div
              key={widget.id}
              className="nd-card overflow-hidden"
              style={{
                background:   widget.style?.backgroundColor ?? 'var(--nd-panel)',
                borderColor:  widget.style?.borderColor     ?? 'var(--nd-border)',
                borderRadius: widget.style?.borderRadius != null
                  ? `${widget.style.borderRadius}px`
                  : 'var(--nd-radius)',
              }}
            >
              <WidgetRenderer widget={widget} />
            </div>
          ))}
        </ReactGridLayout>
      </div>

      {/* Footer watermark */}
      <footer className="text-center py-6 hidden md:block">
        <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
          Powered by <span className="font-semibold" style={{ color: 'var(--nd-primary)' }}>NeuralDash Studio</span>
        </p>
      </footer>
    </div>
  );
}

