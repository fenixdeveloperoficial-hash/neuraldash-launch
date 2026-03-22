/**
 * PlanUI.tsx — all freemium UI components
 *
 * Exports:
 *   UpgradeModalProvider — wrap in Providers.tsx; listens to API 403 bus
 *   useUpgradeModal      — hook to open the modal imperatively
 *   PlanBadge            — "FREE" / "PRO" pill
 *   FeatureLock          — wraps locked UI with overlay + upgrade CTA
 *   LimitBanner          — inline warning at/near resource limits
 *   UsageBar             — compact meter for settings page
 */
'use client';

import {
  useState, useEffect, useCallback,
  createContext, useContext,
  type ReactNode,
} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, Lock, X, Check, Crown,
  LayoutDashboard, Database, FileImage,
  Share2, Palette, AlertTriangle,
} from 'lucide-react';
import { useMutation }   from '@tanstack/react-query';
import toast             from 'react-hot-toast';
import { usersApi, planLimitBus } from '@/lib/api';
import { usePlan }       from '@/hooks/usePlan';

// ─── Upgrade modal context ────────────────────────────────────────────────────
interface UpgradeCtx {
  open:   (message?: string) => void;
  close:  () => void;
  isOpen: boolean;
}
const UpgradeCtx = createContext<UpgradeCtx>({ open: () => {}, close: () => {}, isOpen: false });
export function useUpgradeModal() { return useContext(UpgradeCtx); }

// ─── Pro feature list ─────────────────────────────────────────────────────────
const PRO_FEATURES = [
  { icon: LayoutDashboard, label: 'Unlimited dashboards',    desc: 'Free plan: 3 max' },
  { icon: Database,        label: 'Unlimited datasets',      desc: 'Free plan: 3 max' },
  { icon: FileImage,       label: 'PDF export',              desc: 'Free plan: PNG only' },
  { icon: Share2,          label: 'Public dashboard links',  desc: 'Share with anyone' },
  { icon: Palette,         label: 'Custom themes',           desc: 'Full color control' },
  { icon: Crown,           label: 'Premium templates',       desc: 'All template categories' },
];

// ─── UpgradeModal inner (uncontrolled) ────────────────────────────────────────
function UpgradeModalInner({ isOpen, message, onClose }: { isOpen: boolean; message: string; onClose: () => void }) {
  const upgradeMutation = useMutation({
    mutationFn: () => usersApi.upgrade('pro'),
    onSuccess: (data) => {
      toast(data.message, { icon: '💌', duration: 6000 });
      onClose();
    },
    onError: () => toast.error('Something went wrong. Please try again.'),
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            className="nd-card w-full max-w-md overflow-hidden"
            initial={{ scale: 0.95, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 24 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            {/* Gradient header */}
            <div
              className="relative px-6 pt-6 pb-5 text-center overflow-hidden"
              style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--nd-primary) 20%, var(--nd-panel)), var(--nd-panel))' }}
            >
              <div
                className="absolute -top-8 left-1/2 -translate-x-1/2 w-32 h-32 rounded-full pointer-events-none"
                style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--nd-primary) 30%, transparent), transparent 70%)' }}
              />
              <button onClick={onClose} className="absolute top-4 right-4 nd-btn-ghost p-1.5">
                <X size={15} />
              </button>
              <div
                className="inline-flex w-12 h-12 rounded-2xl items-center justify-center mb-3 relative"
                style={{ background: 'var(--nd-primary)', boxShadow: '0 0 24px color-mix(in srgb, var(--nd-primary) 50%, transparent)' }}
              >
                <Zap size={22} color="white" strokeWidth={2.5} />
              </div>
              <h2 className="font-display font-bold text-xl mb-1" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
                Upgrade to Pro
              </h2>
              {message && <p className="text-sm" style={{ color: 'var(--nd-muted)' }}>{message}</p>}
            </div>

            {/* Features */}
            <div className="px-6 py-4 space-y-3">
              {PRO_FEATURES.map(({ icon: Icon, label, desc }) => (
                <div key={label} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none" style={{ background: 'var(--nd-primary-dim)' }}>
                    <Icon size={14} style={{ color: 'var(--nd-primary)' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>{label}</p>
                    <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>{desc}</p>
                  </div>
                  <Check size={14} style={{ color: 'var(--nd-success)', flexShrink: 0 }} />
                </div>
              ))}
            </div>

            {/* CTA */}
            <div className="px-6 pb-6 pt-2" style={{ borderTop: '1px solid var(--nd-border)' }}>
              <button
                onClick={() => upgradeMutation.mutate()}
                disabled={upgradeMutation.isPending}
                className="nd-btn-primary w-full justify-center py-3 text-base font-bold"
                style={{ boxShadow: '0 0 24px color-mix(in srgb, var(--nd-primary) 40%, transparent)' }}
              >
                {upgradeMutation.isPending
                  ? 'Sending…'
                  : <><Zap size={16} /> Upgrade to Pro</>}
              </button>
              <p className="text-center text-xs mt-3" style={{ color: 'var(--nd-muted)' }}>
                No credit card required right now — we'll be in touch when billing is ready.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── UpgradeModalProvider (mount in Providers.tsx) ────────────────────────────
export function UpgradeModalProvider({ children }: { children: ReactNode }) {
  const [isOpen,  setIsOpen]  = useState(false);
  const [message, setMessage] = useState('');
  const open  = useCallback((msg = '') => { setMessage(msg); setIsOpen(true); }, []);
  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    const handler = (msg: string) => open(msg);
    planLimitBus.on(handler);
    return () => planLimitBus.off(handler);
  }, [open]);

  return (
    <UpgradeCtx.Provider value={{ open, close, isOpen }}>
      {children}
      <UpgradeModalInner isOpen={isOpen} message={message} onClose={close} />
    </UpgradeCtx.Provider>
  );
}

// ─── PlanBadge ────────────────────────────────────────────────────────────────
export function PlanBadge() {
  const { plan, isPro } = usePlan();
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold uppercase"
      style={isPro
        ? { background: 'linear-gradient(90deg, var(--nd-primary), var(--nd-accent))', color: '#fff' }
        : { background: 'var(--nd-panel-2)', color: 'var(--nd-muted)', border: '1px solid var(--nd-border)' }}
    >
      {isPro && <Crown size={9} />}
      {plan.toUpperCase()}
    </span>
  );
}

// ─── FeatureLock ──────────────────────────────────────────────────────────────
interface FeatureLockProps {
  feature:  'publicSharing' | 'premiumTemplates' | 'customThemes';
  label?:   string;
  children: ReactNode;
}

export function FeatureLock({ feature, label, children }: FeatureLockProps) {
  const { canFeature } = usePlan();
  const { open }       = useUpgradeModal();
  if (canFeature(feature)) return <>{children}</>;

  return (
    <div
      className="relative group"
      style={{ opacity: 0.5, pointerEvents: 'none' }}
    >
      {children}
      <button
        className="absolute inset-0 z-10 flex items-center justify-center gap-1.5
                   opacity-0 group-hover:opacity-100 transition-opacity rounded-lg"
        style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)', pointerEvents: 'auto' }}
        onClick={() => open(`${label ?? 'This feature'} requires Pro.`)}
      >
        <Lock size={13} color="white" />
        <span className="text-xs font-semibold text-white">Pro</span>
      </button>
    </div>
  );
}

// ─── LimitBanner ─────────────────────────────────────────────────────────────
export function LimitBanner({ resource }: { resource: 'dashboards' | 'datasets' }) {
  const { plan, limits, usage, isAtLimit } = usePlan();
  const { open }                           = useUpgradeModal();
  const [dismissed, setDismissed]          = useState(false);

  if (plan !== 'free' || dismissed) return null;

  const max  = resource === 'dashboards' ? limits.maxDashboards : limits.maxDatasets;
  const used = resource === 'dashboards' ? usage.dashboards     : usage.datasets;
  const at   = isAtLimit(resource);
  const near = !at && max !== null && used >= max - 1;
  if (!at && !near) return null;

  const accent = at ? 'var(--nd-danger)' : 'var(--nd-warning)';

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3 px-4 py-3 rounded-xl mb-5"
      style={{
        background: `color-mix(in srgb, ${accent} 10%, var(--nd-panel))`,
        border:     `1px solid color-mix(in srgb, ${accent} 28%, transparent)`,
      }}
    >
      <AlertTriangle size={15} style={{ color: accent, flexShrink: 0 }} />
      <p className="flex-1 text-sm" style={{ color: 'var(--nd-text)' }}>
        {at
          ? <>Limit reached — <strong>{used} of {max}</strong> free {resource} used.</>
          : <>Using <strong>{used} of {max}</strong> free {resource}.</>
        }{' '}
        <button
          onClick={() => open(`You've reached the ${resource} limit on the free plan.`)}
          className="font-semibold underline underline-offset-2"
          style={{ color: accent }}
        >
          Upgrade to Pro
        </button>
        {' '}for unlimited.
      </p>
      <button onClick={() => setDismissed(true)} className="nd-btn-ghost p-1 flex-none">
        <X size={12} />
      </button>
    </motion.div>
  );
}

// ─── UsageBar (settings page) ─────────────────────────────────────────────────
export function UsageBar({ label, used, max }: { label: string; used: number; max: number | null }) {
  const pct   = max === null ? 0 : Math.min(100, (used / max) * 100);
  const color = max === null ? 'var(--nd-success)' : pct >= 100 ? 'var(--nd-danger)' : pct >= 75 ? 'var(--nd-warning)' : 'var(--nd-primary)';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--nd-muted)' }}>
        <span>{label}</span>
        <span style={{ color: 'var(--nd-text)', fontWeight: 600 }}>
          {used}{max !== null ? ` / ${max}` : ' / ∞'}
        </span>
      </div>
      <div className="h-1.5 rounded-full" style={{ background: 'var(--nd-border)' }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: max === null ? '20%' : `${pct}%`, background: color, opacity: max === null ? 0.4 : 1 }}
        />
      </div>
    </div>
  );
}
