'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { motion, AnimatePresence }   from 'framer-motion';
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── MODAL ────────────────────────────────────────────────────────────────────
interface ModalProps {
  open:     boolean;
  onClose:  () => void;
  title?:   string;
  subtitle?: string;
  width?:   number;
  children: ReactNode;
  footer?:  ReactNode;
}

export function Modal({ open, onClose, title, subtitle, width = 480, children, footer }: ModalProps) {
  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'var(--nd-overlay)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            className="nd-card flex flex-col overflow-hidden w-full"
            style={{ maxWidth: width, maxHeight: '90vh' }}
            initial={{ scale: 0.95, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 35 }}
          >
            {/* Header */}
            {(title || subtitle) && (
              <div
                className="flex items-start justify-between px-5 py-4 flex-none"
                style={{ borderBottom: '1px solid var(--nd-border)' }}
              >
                <div>
                  {title && (
                    <h2
                      className="font-display font-bold text-base"
                      style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
                    >
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--nd-muted)' }}>
                      {subtitle}
                    </p>
                  )}
                </div>
                <button onClick={onClose} className="nd-btn-ghost p-1.5 ml-4 flex-none">
                  <X size={15} />
                </button>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div
                className="flex-none px-5 py-4"
                style={{ borderTop: '1px solid var(--nd-border)' }}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── TOOLTIP ─────────────────────────────────────────────────────────────────
interface TooltipProps {
  content:  string;
  children: ReactNode;
  side?:    'top' | 'bottom' | 'left' | 'right';
}

export function Tooltip({ content, children, side = 'top' }: TooltipProps) {
  const posClasses: Record<string, string> = {
    top:    'bottom-full mb-2 left-1/2 -translate-x-1/2',
    bottom: 'top-full mt-2 left-1/2 -translate-x-1/2',
    left:   'right-full mr-2 top-1/2 -translate-y-1/2',
    right:  'left-full ml-2 top-1/2 -translate-y-1/2',
  };

  return (
    <div className="relative inline-flex group">
      {children}
      <span
        className={cn(
          'absolute z-50 px-2 py-1 text-xs rounded whitespace-nowrap pointer-events-none',
          'opacity-0 group-hover:opacity-100 transition-opacity duration-150',
          posClasses[side]
        )}
        style={{
          background: 'var(--nd-panel)',
          color:      'var(--nd-text)',
          border:     '1px solid var(--nd-border)',
          boxShadow:  '0 4px 12px rgba(0,0,0,0.3)',
        }}
      >
        {content}
      </span>
    </div>
  );
}

// ─── SPINNER ─────────────────────────────────────────────────────────────────
export function Spinner({ size = 20, color }: { size?: number; color?: string }) {
  return (
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
      className="rounded-full border-2 border-t-transparent flex-none"
      style={{
        width:       size,
        height:      size,
        borderColor: color ?? 'var(--nd-primary)',
        borderTopColor: 'transparent',
      }}
    />
  );
}

// ─── ALERT ────────────────────────────────────────────────────────────────────
type AlertVariant = 'info' | 'success' | 'warning' | 'error';

interface AlertProps {
  variant?:  AlertVariant;
  title?:    string;
  children:  ReactNode;
  onDismiss?: () => void;
}

const ALERT_CONFIG: Record<AlertVariant, { icon: React.ElementType; bg: string; border: string; color: string }> = {
  info:    { icon: Info,          bg: 'rgba(0,229,255,0.08)',  border: 'rgba(0,229,255,0.3)',  color: '#00E5FF' },
  success: { icon: CheckCircle2,  bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.3)', color: '#10B981' },
  warning: { icon: AlertCircle,   bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.3)', color: '#F59E0B' },
  error:   { icon: AlertCircle,   bg: 'rgba(239,68,68,0.08)',  border: 'rgba(239,68,68,0.3)',  color: '#EF4444' },
};

export function Alert({ variant = 'info', title, children, onDismiss }: AlertProps) {
  const cfg  = ALERT_CONFIG[variant];
  const Icon = cfg.icon;

  return (
    <div
      className="flex items-start gap-3 p-4 rounded-xl"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
    >
      <Icon size={16} style={{ color: cfg.color, flexShrink: 0, marginTop: 1 }} />
      <div className="flex-1 min-w-0">
        {title && (
          <p className="text-sm font-semibold mb-0.5" style={{ color: 'var(--nd-text)' }}>
            {title}
          </p>
        )}
        <div className="text-xs" style={{ color: 'var(--nd-muted)' }}>
          {children}
        </div>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="flex-none" style={{ color: 'var(--nd-muted)' }}>
          <X size={13} />
        </button>
      )}
    </div>
  );
}

// ─── EMPTY STATE ─────────────────────────────────────────────────────────────
interface EmptyStateProps {
  icon?:        string;
  title:        string;
  description?: string;
  action?:      ReactNode;
}

export function EmptyState({ icon = '📭', title, description, action }: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-20 px-6 text-center"
    >
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 text-3xl"
        style={{ background: 'var(--nd-primary-dim)', border: '1px dashed var(--nd-primary)' }}
      >
        {icon}
      </div>
      <h3
        className="font-display font-bold text-lg mb-2"
        style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
      >
        {title}
      </h3>
      {description && (
        <p className="text-sm max-w-xs" style={{ color: 'var(--nd-muted)' }}>
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}

// ─── DROPDOWN ────────────────────────────────────────────────────────────────
interface DropdownItem {
  label:     string;
  icon?:     React.ElementType;
  onClick:   () => void;
  danger?:   boolean;
  disabled?: boolean;
  divider?:  boolean;
}

interface DropdownProps {
  trigger:   ReactNode;
  items:     DropdownItem[];
  align?:    'left' | 'right';
}

export function Dropdown({ trigger, items, align = 'right' }: DropdownProps) {
  const [open, setOpen] = useRef(false) as unknown as [boolean, (v: boolean) => void];
  // Simple implementation using state hoisted to parent would be better;
  // for now, use CSS hover trick
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        ref.current.querySelector('[data-dropdown-menu]')?.classList.add('hidden');
      }
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  return (
    <div ref={ref} className="relative inline-block">
      <div
        onClick={() => {
          const menu = ref.current?.querySelector('[data-dropdown-menu]');
          menu?.classList.toggle('hidden');
        }}
      >
        {trigger}
      </div>
      <div
        data-dropdown-menu
        className={cn(
          'hidden absolute z-50 mt-1 py-1 rounded-xl min-w-[160px] shadow-xl',
          align === 'right' ? 'right-0' : 'left-0'
        )}
        style={{
          background: 'var(--nd-panel)',
          border:     '1px solid var(--nd-border)',
        }}
      >
        {items.map((item, i) => (
          item.divider ? (
            <div key={i} className="my-1 mx-3 h-px" style={{ background: 'var(--nd-border)' }} />
          ) : (
            <button
              key={i}
              onClick={() => {
                if (!item.disabled) {
                  item.onClick();
                  ref.current?.querySelector('[data-dropdown-menu]')?.classList.add('hidden');
                }
              }}
              disabled={item.disabled}
              className={cn(
                'w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors text-left',
                item.disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-[var(--nd-panel-2)]'
              )}
              style={{ color: item.danger ? 'var(--nd-danger)' : 'var(--nd-text)' }}
            >
              {item.icon && <item.icon size={13} />}
              {item.label}
            </button>
          )
        ))}
      </div>
    </div>
  );
}

// ─── TABS ─────────────────────────────────────────────────────────────────────
interface Tab {
  id:     string;
  label:  string;
  icon?:  React.ElementType;
}

interface TabsProps {
  tabs:     Tab[];
  active:   string;
  onChange: (id: string) => void;
}

export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div
      className="flex items-center gap-1 p-1 rounded-xl"
      style={{ background: 'var(--nd-panel-2)', border: '1px solid var(--nd-border)' }}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
            style={{
              background: isActive ? 'var(--nd-panel)' : 'transparent',
              color:      isActive ? 'var(--nd-text)' : 'var(--nd-muted)',
              boxShadow:  isActive ? '0 1px 4px rgba(0,0,0,0.2)' : 'none',
            }}
          >
            {tab.icon && <tab.icon size={12} />}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── STAT CARD ───────────────────────────────────────────────────────────────
interface StatCardProps {
  label:   string;
  value:   string | number;
  change?: number;
  icon?:   React.ElementType;
  color?:  string;
}

export function StatCard({ label, value, change, icon: Icon, color = 'var(--nd-primary)' }: StatCardProps) {
  const isPositive = (change ?? 0) >= 0;

  return (
    <div
      className="nd-card p-5 flex items-start gap-4"
      style={{ borderLeft: `3px solid ${color}` }}
    >
      {Icon && (
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-none"
          style={{ background: color + '20' }}
        >
          <Icon size={18} style={{ color }} />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--nd-muted)' }}>
          {label}
        </p>
        <p className="text-2xl font-bold mt-1" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
          {value}
        </p>
        {change != null && (
          <p
            className="text-xs mt-1 font-semibold"
            style={{ color: isPositive ? 'var(--nd-success)' : 'var(--nd-danger)' }}
          >
            {isPositive ? '↑' : '↓'} {Math.abs(change).toFixed(1)}%
          </p>
        )}
      </div>
    </div>
  );
}
