'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Database, FileText,
  Settings, ChevronLeft, ChevronRight,
  Hexagon, Plus, X, Loader2,
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useUIStore } from '@/stores';
import { dashboardsApi } from '@/lib/api';
import { cn } from '@/lib/utils';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { icon: LayoutDashboard, label: 'Dashboards', href: '/dashboard' },
      { icon: Database,        label: 'Datasets',   href: '/datasets'  },
    ],
  },
  {
    label: 'Tools',
    items: [
      { icon: FileText, label: 'Templates', href: '/templates' },
      { icon: Settings, label: 'Settings',  href: '/settings'  },
    ],
  },
];

// ─── Inline "New Dashboard" modal ────────────────────────────────────────────
function NewDashboardModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const router          = useRouter();
  const qc              = useQueryClient();

  const createMutation = useMutation({
    mutationFn: () => dashboardsApi.create(name.trim() || 'Untitled Dashboard'),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success('Dashboard created');
      onClose();
      router.push(`/dashboard/${d.id}`);
    },
    onError: () => toast.error('Failed to create dashboard'),
  });

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'var(--nd-overlay)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className="nd-card w-full max-w-sm p-6 mx-4"
        initial={{ scale: 0.95, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2
            className="font-display font-bold text-base"
            style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
          >
            New Dashboard
          </h2>
          <button onClick={onClose} className="nd-btn-ghost p-1.5">
            <X size={15} />
          </button>
        </div>

        <div className="space-y-2 mb-5">
          <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
            Dashboard name
          </label>
          <input
            autoFocus
            className="nd-input"
            placeholder="e.g. Q4 Sales Overview"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter')  createMutation.mutate();
              if (e.key === 'Escape') onClose();
            }}
          />
        </div>

        <div className="flex gap-2">
          <button onClick={onClose} className="nd-btn-ghost flex-1 justify-center py-2 text-sm">
            Cancel
          </button>
          <button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
            className="nd-btn-primary flex-1 justify-center py-2 text-sm"
          >
            {createMutation.isPending ? (
              <><Loader2 size={13} className="animate-spin" /> Creating…</>
            ) : (
              <>Create</>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
export function Sidebar({ collapsed, onNavClick }: { collapsed: boolean; onNavClick?: () => void }) {
  const pathname        = usePathname();
  const router          = useRouter();
  const { toggleSidebar } = useUIStore();
  const [modalOpen, setModalOpen] = useState(false);

  function navigate(href: string) {
    router.push(href);
    onNavClick?.();
  }

  return (
    <>
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div
          className="flex items-center gap-3 px-4 py-4 select-none cursor-pointer"
          style={{ height: 56, borderBottom: '1px solid var(--nd-border)' }}
          onClick={() => navigate('/dashboard')}
        >
          <div
            className="flex-none flex items-center justify-center rounded-lg w-8 h-8"
            style={{
              background:  'var(--nd-primary)',
              boxShadow:   '0 0 16px color-mix(in srgb, var(--nd-primary) 50%, transparent)',
            }}
          >
            <Hexagon size={16} color="white" strokeWidth={2.5} />
          </div>
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              className="font-display font-bold text-base tracking-tight"
              style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
            >
              NeuralDash
            </motion.span>
          )}
        </div>

        {/* New dashboard button */}
        <div className="px-3 py-3">
          {collapsed ? (
            <button
              onClick={() => setModalOpen(true)}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-all
                         hover:brightness-110 active:scale-95"
              style={{ background: 'var(--nd-primary)' }}
              title="New Dashboard"
            >
              <Plus size={14} color="white" />
            </button>
          ) : (
            <button
              onClick={() => setModalOpen(true)}
              className="nd-btn-primary w-full justify-center text-xs py-2"
            >
              <Plus size={14} /> New Dashboard
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-1 overflow-y-auto space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p
                  className="px-2 mb-1 text-xs font-semibold uppercase tracking-widest"
                  style={{ color: 'var(--nd-muted)' }}
                >
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = pathname?.startsWith(item.href.split('?')[0]);
                  return (
                    <button
                      key={item.href}
                      onClick={() => navigate(item.href)}
                      className={cn(
                        'nd-nav-item w-full',
                        isActive && 'active',
                        collapsed && 'justify-center px-0 pl-0'
                      )}
                      title={collapsed ? item.label : undefined}
                    >
                      <item.icon size={17} />
                      {!collapsed && <span>{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse toggle */}
        <div
          className="px-3 py-3 flex items-center"
          style={{ borderTop: '1px solid var(--nd-border)' }}
        >
          <button
            onClick={toggleSidebar}
            className="nd-btn-ghost p-1.5 rounded-md"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
          {!collapsed && (
            <span className="ml-auto text-xs" style={{ color: 'var(--nd-muted)' }}>
              Ctrl+B
            </span>
          )}
        </div>
      </div>

      {/* New dashboard modal */}
      <AnimatePresence>
        {modalOpen && (
          <NewDashboardModal onClose={() => setModalOpen(false)} />
        )}
      </AnimatePresence>
    </>
  );
}
