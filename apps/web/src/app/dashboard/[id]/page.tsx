'use client';

import { useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery }          from '@tanstack/react-query';
import { motion }            from 'framer-motion';
import { Maximize2 }         from 'lucide-react';

import { AppShell }          from '@/components/layout/AppShell';
import { DashboardCanvas }   from '@/components/canvas/DashboardCanvas';
import { RightPanel }        from '@/components/layout/RightPanel';
import { MobileDashboardViewer } from '@/components/mobile/MobileDashboardViewer';
import { useDashboardStore, useUIStore } from '@/stores';
import { dashboardsApi }     from '@/lib/api';
import { useWebSocket }      from '@/hooks/useWebSocket';
import { useRequireAuth }    from '@/hooks/useAuth';

export default function DashboardEditorPage() {
  const { id }     = useParams<{ id: string }>();
  const router     = useRouter();
  const canvasRef  = useRef<HTMLDivElement>(null);

  useRequireAuth();

  const { setActiveDashboard, activeDashboard } = useDashboardStore();
  const { rightPanelOpen } = useUIStore();

  const { data: dashboard, isLoading, isError } = useQuery({
    queryKey: ['dashboard', id],
    queryFn:  () => dashboardsApi.get(id),
    enabled:  !!id,
  });

  useEffect(() => {
    if (dashboard) setActiveDashboard(dashboard);
  }, [dashboard, setActiveDashboard]);

  useWebSocket(id);

  // Keyboard shortcuts (desktop only)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        useUIStore.getState().openCommandPalette();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault();
        useUIStore.getState().toggleSidebar();
      }
      if (e.key === 'Escape') {
        useUIStore.getState().selectWidget(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (isError) {
    return (
      <AppShell>
        <div className="flex h-full items-center justify-center flex-col gap-4 p-8">
          <p className="text-2xl">🚫</p>
          <p className="font-semibold text-center" style={{ color: 'var(--nd-text)' }}>
            Dashboard not found
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="nd-btn-primary text-sm"
          >
            Back to dashboards
          </button>
        </div>
      </AppShell>
    );
  }

  const spinner = (
    <div className="flex h-full items-center justify-center">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
        className="w-8 h-8 rounded-full border-2 border-t-transparent"
        style={{ borderColor: 'var(--nd-primary)' }}
      />
    </div>
  );

  return (
    <AppShell
      showRightPanel
      rightPanelContent={rightPanelOpen ? <RightPanel canvasRef={canvasRef} /> : null}
    >
      {isLoading ? (
        spinner
      ) : (
        <>
          {/* ── Desktop editor ── shown on md+ */}
          <div className="hidden md:flex h-full flex-col">
            <DashboardCanvas canvasRef={canvasRef} />
          </div>

          {/* ── Mobile viewer ── shown below md */}
          {activeDashboard && (
            <div className="flex md:hidden h-full flex-col">
              {/* Read-only banner */}
              <div
                className="flex items-center justify-between px-4 py-2 flex-none text-xs"
                style={{
                  background:   'var(--nd-panel)',
                  borderBottom: '1px solid var(--nd-border)',
                  color:        'var(--nd-muted)',
                }}
              >
                <span>
                  <strong style={{ color: 'var(--nd-primary)' }}>View mode</strong>
                  {' '}— pinch to zoom · tap widget to inspect
                </span>
                <button
                  onClick={() => {
                    /* Share the public URL if available */
                    if (activeDashboard.shareToken) {
                      const url = `${window.location.origin}/public/${activeDashboard.shareToken}`;
                      navigator.share?.({ url, title: activeDashboard.name }).catch(() => {});
                    }
                  }}
                  className="nd-btn-ghost p-1"
                  style={{ display: activeDashboard.shareToken ? undefined : 'none' }}
                >
                  <Maximize2 size={14} />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <MobileDashboardViewer dashboard={activeDashboard} readOnly />
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
