'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useUIStore } from '@/stores';
import { Sidebar }        from './Sidebar';
import { Topbar }         from './Topbar';
import { RightPanel }     from './RightPanel';
import { CommandPalette } from './CommandPalette';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Database, FileText,
  Settings, X, Hexagon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Bottom nav items (mobile only) ──────────────────────────────────────────
const BOTTOM_NAV = [
  { icon: LayoutDashboard, label: 'Dashboards', href: '/dashboard' },
  { icon: Database,        label: 'Datasets',   href: '/datasets'  },
  { icon: FileText,        label: 'Templates',  href: '/templates' },
  { icon: Settings,        label: 'Settings',   href: '/settings'  },
];

// ─── Mobile drawer (slide-in from left) ──────────────────────────────────────
function MobileDrawer({ onClose }: { onClose: () => void }) {
  // Close on back navigation
  useEffect(() => {
    const handler = (e: PopStateEvent) => { onClose(); };
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, [onClose]);

  return (
    <>
      {/* Scrim */}
      <motion.div
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(2px)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      {/* Drawer panel */}
      <motion.div
        className="fixed left-0 top-0 bottom-0 z-50 w-[260px] flex flex-col overflow-hidden"
        style={{ background: 'var(--nd-panel)', borderRight: '1px solid var(--nd-border)' }}
        initial={{ x: -260 }}
        animate={{ x: 0 }}
        exit={{ x: -260 }}
        transition={{ type: 'spring', stiffness: 320, damping: 35 }}
      >
        {/* Close button inside drawer */}
        <div
          className="flex items-center justify-between px-4 py-4"
          style={{ borderBottom: '1px solid var(--nd-border)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--nd-primary)' }}
            >
              <Hexagon size={16} color="white" strokeWidth={2.5} />
            </div>
            <span
              className="font-display font-bold text-base"
              style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
            >
              NeuralDash
            </span>
          </div>
          <button onClick={onClose} className="nd-btn-ghost p-1.5">
            <X size={16} />
          </button>
        </div>

        {/* Full sidebar content inside drawer */}
        <div className="flex-1 overflow-hidden">
          <Sidebar collapsed={false} onNavClick={onClose} />
        </div>
      </motion.div>
    </>
  );
}

// ─── AppShell props ───────────────────────────────────────────────────────────
interface AppShellProps {
  children:           React.ReactNode;
  showRightPanel?:    boolean;
  rightPanelContent?: React.ReactNode;
}

export function AppShell({ children, showRightPanel, rightPanelContent }: AppShellProps) {
  const {
    sidebarCollapsed,
    rightPanelOpen,
    commandPaletteOpen,
    mobileDrawerOpen,
    closeMobileDrawer,
  } = useUIStore();

  const pathname    = usePathname();
  const router      = useRouter();
  const sidebarWidth = sidebarCollapsed ? 64 : 240;

  return (
    <div
      className="flex h-[100dvh] w-screen overflow-hidden"
      style={{ background: 'var(--nd-bg)' }}
    >
      {/* ── Desktop sidebar (hidden on mobile) ─────────────────────────── */}
      <motion.div
        animate={{ width: sidebarWidth }}
        transition={{ type: 'spring', stiffness: 300, damping: 35 }}
        className="hidden md:flex flex-none overflow-hidden flex-col"
        style={{
          background:  'var(--nd-panel)',
          borderRight: '1px solid var(--nd-border)',
        }}
      >
        <Sidebar collapsed={sidebarCollapsed} />
      </motion.div>

      {/* ── Main area ───────────────────────────────────────────────────── */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Topbar */}
        <div style={{ borderBottom: '1px solid var(--nd-border)', background: 'var(--nd-panel)' }}>
          <Topbar />
        </div>

        {/* Content + optional right panel */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <main className="flex-1 overflow-hidden">{children}</main>

          {/* Right Panel (desktop only — too narrow on mobile) */}
          <AnimatePresence>
            {showRightPanel && rightPanelOpen && (
              <motion.div
                key="right-panel"
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 320, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 35 }}
                className="hidden md:flex flex-none overflow-hidden"
                style={{
                  borderLeft: '1px solid var(--nd-border)',
                  background: 'var(--nd-panel)',
                }}
              >
                <div style={{ width: 320 }}>
                  {rightPanelContent ?? <RightPanel />}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Mobile bottom navigation bar ───────────────────────────── */}
        <nav
          className="flex md:hidden items-center justify-around flex-none"
          style={{
            borderTop:       '1px solid var(--nd-border)',
            background:      'var(--nd-panel)',
            height:          56,
            paddingBottom:   'env(safe-area-inset-bottom, 0px)',
          }}
        >
          {BOTTOM_NAV.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full
                           transition-colors"
                style={{ color: active ? 'var(--nd-primary)' : 'var(--nd-muted)' }}
              >
                <item.icon size={20} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ── Mobile slide-out drawer ─────────────────────────────────────── */}
      <AnimatePresence>
        {mobileDrawerOpen && <MobileDrawer onClose={closeMobileDrawer} />}
      </AnimatePresence>

      {/* Command Palette */}
      <AnimatePresence>
        {commandPaletteOpen && <CommandPalette />}
      </AnimatePresence>
    </div>
  );
}
