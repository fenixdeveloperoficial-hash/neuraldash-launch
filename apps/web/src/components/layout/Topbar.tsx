'use client';

import { useRef, useState, useEffect } from 'react';
import {
  Search, Bell, Share2, Sun, Moon, Save, Loader2,
  LogOut, Settings, User, ChevronRight, Check,
  AlertTriangle, Info, Zap, X, Menu, Lock,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore, useDashboardStore } from '@/stores';
import { useThemeStore }  from '@/stores/themeStore';
import { useAuth }        from '@/hooks/useAuth';
import { usePlan }        from '@/hooks/usePlan';
import { dashboardsApi }  from '@/lib/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter }      from 'next/navigation';
import toast              from 'react-hot-toast';
import { PlanBadge, useUpgradeModal } from '@/components/plan/PlanUI';

// ─── Notification item shape ──────────────────────────────────────────────────
interface NotificationItem {
  id:     string;
  icon:   React.ElementType;
  color:  string;
  title:  string;
  body:   string;
  time:   string;
  read:   boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id:    'n1',
    icon:  Zap,
    color: '#7B3FF2',
    title: 'Rule triggered',
    body:  'Revenue below target on "My Startup Metrics"',
    time:  '2m ago',
    read:  false,
  },
  {
    id:    'n2',
    icon:  Info,
    color: '#00E5FF',
    title: 'Dashboard shared',
    body:  'Public link is active for "Ecommerce Dashboard"',
    time:  '1h ago',
    read:  false,
  },
  {
    id:    'n3',
    icon:  AlertTriangle,
    color: '#F59E0B',
    title: 'Export complete',
    body:  'Your CSV export is ready to download',
    time:  '3h ago',
    read:  true,
  },
];

// ─── Small dropdown wrapper ───────────────────────────────────────────────────
function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return { open, setOpen, ref };
}

// ─── Notifications dropdown ───────────────────────────────────────────────────
function NotificationsDropdown() {
  const { open, setOpen, ref } = useDropdown();
  const [items, setItems] = useState(INITIAL_NOTIFICATIONS);

  const unreadCount = items.filter((n) => !n.read).length;

  const markAllRead = () => setItems((prev) => prev.map((n) => ({ ...n, read: true })));
  const dismiss = (id: string) => setItems((prev) => prev.filter((n) => n.id !== id));

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="nd-btn-ghost p-2 relative"
        title="Notifications"
      >
        <Bell size={15} />
        {unreadCount > 0 && (
          <span
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full text-[9px] font-bold
                       flex items-center justify-center"
            style={{ background: 'var(--nd-accent)', color: '#fff' }}
          />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-2 z-[200] w-80 rounded-xl overflow-hidden shadow-2xl"
            style={{ background: 'var(--nd-panel)', border: '1px solid var(--nd-border)' }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-3"
              style={{ borderBottom: '1px solid var(--nd-border)' }}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span
                    className="text-xs px-1.5 py-0.5 rounded-full font-bold"
                    style={{ background: 'var(--nd-accent)', color: '#fff' }}
                  >
                    {unreadCount}
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs flex items-center gap-1"
                  style={{ color: 'var(--nd-primary)' }}
                >
                  <Check size={11} /> Mark all read
                </button>
              )}
            </div>

            {/* Items */}
            <div className="max-h-72 overflow-y-auto">
              {items.length === 0 ? (
                <div className="py-10 text-center text-xs" style={{ color: 'var(--nd-muted)' }}>
                  No notifications
                </div>
              ) : (
                items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--nd-panel-2)]"
                      style={{ opacity: item.read ? 0.65 : 1 }}
                    >
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-none mt-0.5"
                        style={{ background: item.color + '20' }}
                      >
                        <Icon size={13} style={{ color: item.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: 'var(--nd-text)' }}>
                          {item.title}
                        </p>
                        <p className="text-xs mt-0.5 line-clamp-2" style={{ color: 'var(--nd-muted)' }}>
                          {item.body}
                        </p>
                        <p className="text-xs mt-1" style={{ color: 'var(--nd-muted)', opacity: 0.7 }}>
                          {item.time}
                        </p>
                      </div>
                      <button
                        onClick={() => dismiss(item.id)}
                        className="flex-none p-1 rounded hover:bg-[var(--nd-border)] transition-colors mt-0.5"
                        title="Dismiss"
                      >
                        <X size={11} style={{ color: 'var(--nd-muted)' }} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Account dropdown ─────────────────────────────────────────────────────────
function AccountDropdown() {
  const { open, setOpen, ref } = useDropdown();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useThemeStore();
  const router = useRouter();
  const { open: openUpgrade } = useUpgradeModal();

  const userInitials = user?.name
    ? user.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold
                   text-white transition-all hover:ring-2 hover:ring-[var(--nd-primary)] hover:ring-offset-1
                   ring-offset-[var(--nd-panel)]"
        style={{ background: 'var(--nd-primary)' }}
        title={user?.name ?? 'Account'}
      >
        {userInitials}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-2 z-[200] w-56 rounded-xl overflow-hidden shadow-2xl"
            style={{ background: 'var(--nd-panel)', border: '1px solid var(--nd-border)' }}
          >
            {/* User info */}
            <div
              className="px-4 py-3"
              style={{ borderBottom: '1px solid var(--nd-border)' }}
            >
              <p className="text-sm font-semibold truncate" style={{ color: 'var(--nd-text)' }}>
                {user?.name ?? 'User'}
              </p>
              <p className="text-xs truncate mt-0.5" style={{ color: 'var(--nd-muted)' }}>
                {user?.email ?? '—'}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <PlanBadge />
              </div>
            </div>
            
            {/* Actions */}
            <div className="py-1">
              <button
                onClick={() => { setOpen(false); router.push('/settings'); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm
                           hover:bg-[var(--nd-panel-2)] transition-colors"
                style={{ color: 'var(--nd-text)' }}
              >
                <Settings size={14} style={{ color: 'var(--nd-muted)' }} />
                Settings
                <ChevronRight size={12} className="ml-auto" style={{ color: 'var(--nd-muted)' }} />
              </button>

              <button
                onClick={() => { setOpen(false); router.push('/settings'); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm
                           hover:bg-[var(--nd-panel-2)] transition-colors"
                style={{ color: 'var(--nd-text)' }}
              >
                <User size={14} style={{ color: 'var(--nd-muted)' }} />
                Profile
              </button>

              {/* Dark/light toggle in-menu */}
              <button
                onClick={() => { toggleMode(); setOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm
                           hover:bg-[var(--nd-panel-2)] transition-colors"
                style={{ color: 'var(--nd-text)' }}
              >
                {mode === 'dark' ? (
                  <Sun size={14} style={{ color: 'var(--nd-muted)' }} />
                ) : (
                  <Moon size={14} style={{ color: 'var(--nd-muted)' }} />
                )}
                {mode === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>

              {user?.plan === 'free' && (
                <button
                  onClick={() => { setOpen(false); openUpgrade(); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold
                             hover:bg-[var(--nd-panel-2)] transition-colors"
                  style={{ color: 'var(--nd-primary)' }}
                >
                  <Zap size={14} />
                  Upgrade to Pro
                </button>
              )}
            </div>

            <div style={{ height: 1, background: 'var(--nd-border)' }} />

            <div className="py-1">
              <button
                onClick={() => { setOpen(false); logout(); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm
                           hover:bg-[var(--nd-panel-2)] transition-colors"
                style={{ color: 'var(--nd-danger)' }}
              >
                <LogOut size={14} />
                Log out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Share panel ──────────────────────────────────────────────────────────────
function ShareButton() {
  const { activeDashboard } = useDashboardStore();
  const qc                  = useQueryClient();
  const { canFeature }      = usePlan();
  const { open: openUpgrade } = useUpgradeModal();

  const shareMutation = useMutation({
    mutationFn: () => dashboardsApi.share(activeDashboard!.id, !activeDashboard!.isPublic),
    onSuccess: ({ shareToken }) => {
      qc.invalidateQueries({ queryKey: ['dashboard', activeDashboard?.id] });
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      if (!activeDashboard!.isPublic) {
        const url = `${window.location.origin}/public/${shareToken}`;
        navigator.clipboard.writeText(url).catch(() => {});
        toast.success('Dashboard is public — link copied!', { icon: '🔗', duration: 4000 });
      } else {
        toast.success('Dashboard is now private');
      }
    },
    onError: () => toast.error('Failed to update sharing'),
  });

  if (!activeDashboard) return null;

  // Free users: show a locked share button that opens the upgrade modal
  if (!canFeature('publicSharing')) {
    return (
      <button
        onClick={() => openUpgrade('Public dashboard sharing requires a Pro plan.')}
        className="nd-btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
        style={{ opacity: 0.7 }}
        title="Pro feature — upgrade to share"
      >
        <Lock size={12} />
        Share
      </button>
    );
  }

  return (
    <button
      onClick={() => shareMutation.mutate()}
      disabled={shareMutation.isPending}
      className="nd-btn-primary text-xs py-1.5 px-3"
      style={activeDashboard.isPublic ? { background: 'var(--nd-success)' } : undefined}
    >
      {shareMutation.isPending ? (
        <Loader2 size={13} className="animate-spin" />
      ) : (
        <Share2 size={13} />
      )}
      {activeDashboard.isPublic ? 'Shared' : 'Share'}
    </button>
  );
}

// ─── Main Topbar ──────────────────────────────────────────────────────────────
export function Topbar() {
  const { openCommandPalette, openMobileDrawer }               = useUIStore();
  const { activeDashboard, isDirty, isSaving, markSaved } = useDashboardStore();
  const { mode, toggleMode }                               = useThemeStore();
  const qc                                                 = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activeDashboard) return;
      await dashboardsApi.update(activeDashboard.id, {
        name:        activeDashboard.name,
        description: activeDashboard.description,
        theme:       activeDashboard.theme,
      });
    },
    onSuccess: () => {
      markSaved();
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success('Dashboard saved');
    },
    onError: () => toast.error('Failed to save dashboard'),
  });

  return (
    <div className="flex items-center h-14 px-3 md:px-4 gap-2 md:gap-3">
      {/* ── Mobile: hamburger button (hidden on desktop) ── */}
      <button
        onClick={openMobileDrawer}
        className="nd-btn-ghost p-2 flex md:hidden"
        title="Open menu"
      >
        <Menu size={18} />
      </button>
      {/* Breadcrumb — truncated on mobile */}
      {activeDashboard && (
        <div className="hidden sm:flex items-center gap-2 mr-2">
          <span className="text-xs" style={{ color: 'var(--nd-muted)' }}>Dashboards</span>
          <span className="text-xs" style={{ color: 'var(--nd-muted)' }}>/</span>
          <span className="text-sm font-medium truncate max-w-[160px]" style={{ color: 'var(--nd-text)' }}>
            {activeDashboard.name}
          </span>
          {isDirty && (
            <span className="nd-badge nd-badge-warning text-xs">Unsaved</span>
          )}
        </div>
      )}

      {/* Search — hidden on xs, compact on sm+ */}
      <button
        onClick={openCommandPalette}
        className="hidden sm:flex items-center gap-2 flex-1 max-w-72 h-8 px-3 rounded-lg text-sm
                   transition-all hover:brightness-110"
        style={{
          background: 'var(--nd-panel-2)',
          border:     '1px solid var(--nd-border)',
          color:      'var(--nd-muted)',
        }}
      >
        <Search size={13} />
        <span className="text-xs">Search anything...</span>
        <kbd
          className="ml-auto text-xs px-1 rounded hidden lg:block"
          style={{ background: 'var(--nd-border)', color: 'var(--nd-muted)' }}
        >
          ⌘K
        </kbd>
      </button>

      <div className="flex-1" />

      {/* Actions */}
      <div className="flex items-center gap-0.5 md:gap-1">
        {/* Save — hidden on mobile (auto-save handles it) */}
        {activeDashboard && (
          <button
            onClick={() => saveMutation.mutate()}
            disabled={!isDirty || saveMutation.isPending}
            className="hidden sm:inline-flex nd-btn-ghost items-center gap-1.5 text-xs"
            style={{ opacity: isDirty ? 1 : 0.4 }}
            title="Save dashboard"
          >
            {saveMutation.isPending
              ? <Loader2 size={13} className="animate-spin" />
              : <Save    size={13} />}
            <span className="hidden md:inline">Save</span>
          </button>
        )}

        {/* Share */}
        <div className="hidden sm:block">
          <ShareButton />
        </div>

        {/* Notifications */}
        <NotificationsDropdown />

        {/* Theme quick-toggle — hidden on mobile (available in account menu) */}
        <button
          onClick={toggleMode}
          className="hidden md:inline-flex nd-btn-ghost p-2"
          title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {mode === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        {/* Account */}
        <AccountDropdown />
      </div>
    </div>
  );
}
