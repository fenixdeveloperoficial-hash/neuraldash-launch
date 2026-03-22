'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, LayoutDashboard, MoreHorizontal, Copy, Trash2, Share2, Clock } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

import { AppShell }       from '@/components/layout/AppShell';
import { dashboardsApi }  from '@/lib/api';
import { useRequireAuth } from '@/hooks/useAuth';
import { usePlan }        from '@/hooks/usePlan';
import { LimitBanner, useUpgradeModal } from '@/components/plan/PlanUI';
import type { Dashboard } from '@neuraldash/types';

export default function DashboardListPage() {
  const router = useRouter();
  const qc     = useQueryClient();
  const { isLoading: authLoading } = useRequireAuth();
  const { dashboardsAtLimit }       = usePlan();
  const { open: openUpgrade }       = useUpgradeModal();
  const [creating, setCreating] = useState(false);
  const [newName,  setNewName]  = useState('');

  const { data: dashboards = [], isLoading } = useQuery({
    queryKey: ['dashboards'],
    queryFn:  dashboardsApi.list,
  });

  const createMutation = useMutation({
    mutationFn: () => dashboardsApi.create(newName || 'Untitled Dashboard'),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      router.push(`/dashboard/${d.id}`);
      toast.success('Dashboard created');
    },
    onError: () => toast.error('Failed to create dashboard'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => dashboardsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success('Dashboard deleted');
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => dashboardsApi.duplicate(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success('Dashboard duplicated');
    },
  });

  const shareMutation = useMutation({
    mutationFn: (id: string) => dashboardsApi.share(id, true),
    onSuccess: ({ shareToken }) => {
      const url = `${window.location.origin}/public/${shareToken}`;
      navigator.clipboard.writeText(url).catch(() => {});
      toast.success('Share link copied to clipboard!', { duration: 4000, icon: '🔗' });
      qc.invalidateQueries({ queryKey: ['dashboards'] });
    },
    onError: () => toast.error('Failed to create share link'),
  });

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 nd-page-content">

          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8"
          >
            <div>
              <h1
                className="font-display font-bold text-2xl"
                style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
              >
                Dashboards
              </h1>
              <p className="text-sm mt-1" style={{ color: 'var(--nd-muted)' }}>
                {dashboards.length} dashboard{dashboards.length !== 1 ? 's' : ''}
              </p>
            </div>
            <button
              onClick={() => {
                if (dashboardsAtLimit) {
                  openUpgrade("You've reached the free-plan limit of 3 dashboards.");
                } else {
                  setCreating(true);
                }
              }}
              className="nd-btn-primary"
            >
              <Plus size={15} /> New Dashboard
            </button>
          </motion.div>

          <LimitBanner resource="dashboards" />

          {/* Create form */}
          {creating && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="nd-card p-5 mb-6 flex items-center gap-3"
            >
              <input
                autoFocus
                className="nd-input flex-1"
                placeholder="Dashboard name…"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') createMutation.mutate();
                  if (e.key === 'Escape') { setCreating(false); setNewName(''); }
                }}
              />
              <button
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending}
                className="nd-btn-primary"
              >
                Create
              </button>
              <button
                onClick={() => { setCreating(false); setNewName(''); }}
                className="nd-btn-ghost"
              >
                Cancel
              </button>
            </motion.div>
          )}

          {/* Dashboard grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="nd-skeleton h-44 rounded-xl" />
              ))}
            </div>
          ) : dashboards.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-24"
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                style={{ background: 'var(--nd-primary-dim)', border: '1px dashed var(--nd-primary)' }}
              >
                <LayoutDashboard size={28} style={{ color: 'var(--nd-primary)' }} />
              </div>
              <h2 className="font-display font-bold text-lg mb-2" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
                No dashboards yet
              </h2>
              <p className="text-sm mb-6" style={{ color: 'var(--nd-muted)' }}>
                Create your first dashboard to get started
              </p>
              <button onClick={() => setCreating(true)} className="nd-btn-primary">
                <Plus size={15} /> Create Dashboard
              </button>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {dashboards.map((d, i) => (
                <DashboardCard
                  key={d.id}
                  dashboard={d}
                  delay={i * 0.05}
                  onClick={() => router.push(`/dashboard/${d.id}`)}
                  onDuplicate={() => duplicateMutation.mutate(d.id)}
                  onDelete={() => deleteMutation.mutate(d.id)}
                  onShare={() => shareMutation.mutate(d.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// ─── Dashboard Card ───────────────────────────────────────────────────────────
function DashboardCard({
  dashboard, delay, onClick, onDuplicate, onDelete, onShare,
}: {
  dashboard: Dashboard;
  delay: number;
  onClick: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onShare: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="nd-card group cursor-pointer overflow-hidden transition-all duration-200 hover:scale-[1.01]"
      style={{ minHeight: 176 }}
      onMouseLeave={() => setMenuOpen(false)}
    >
      {/* Thumbnail / gradient preview */}
      <div
        className="h-28 relative flex items-center justify-center"
        style={{ background: `linear-gradient(135deg, var(--nd-primary-dim), var(--nd-panel-2))` }}
        onClick={onClick}
      >
        <LayoutDashboard size={36} style={{ color: 'var(--nd-primary)', opacity: 0.5 }} />
        {dashboard.isPublic && (
          <span className="absolute top-2 right-2 nd-badge nd-badge-success text-xs">Public</span>
        )}
      </div>

      {/* Info */}
      <div className="p-4 flex items-start justify-between" onClick={onClick}>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate" style={{ color: 'var(--nd-text)' }}>
            {dashboard.name}
          </p>
          <div className="flex items-center gap-1 mt-1" style={{ color: 'var(--nd-muted)' }}>
            <Clock size={11} />
            <span className="text-xs">{format(new Date(dashboard.updatedAt), 'MMM d, yyyy')}</span>
          </div>
        </div>

        {/* Context menu */}
        <div className="relative ml-2" onClick={(e) => e.stopPropagation()}>
          <button
            className="nd-btn-ghost p-1.5 opacity-0 group-hover:opacity-100"
            onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
          >
            <MoreHorizontal size={15} />
          </button>
          {menuOpen && (
            <div
              className="absolute right-0 top-8 z-50 rounded-xl overflow-hidden shadow-xl"
              style={{ background: 'var(--nd-panel)', border: '1px solid var(--nd-border)', width: 160 }}
            >
              <button
                className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-[var(--nd-panel-2)] transition-colors"
                style={{ color: 'var(--nd-text)' }}
                onClick={() => { onDuplicate(); setMenuOpen(false); }}
              >
                <Copy size={13} /> Duplicate
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-[var(--nd-panel-2)] transition-colors"
                style={{ color: 'var(--nd-text)' }}
                onClick={() => { onShare(); setMenuOpen(false); }}
              >
                <Share2 size={13} /> {dashboard.isPublic ? 'Copy link' : 'Share'}
              </button>
              <div style={{ height: 1, background: 'var(--nd-border)' }} />
              <button
                className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-[var(--nd-panel-2)] transition-colors"
                style={{ color: 'var(--nd-danger)' }}
                onClick={() => { onDelete(); setMenuOpen(false); }}
              >
                <Trash2 size={13} /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
