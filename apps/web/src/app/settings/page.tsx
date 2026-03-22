'use client';

import { useState }         from 'react';
import { motion }           from 'framer-motion';
import { AppShell }         from '@/components/layout/AppShell';
import { useThemeStore }    from '@/stores/themeStore';
import { useRequireAuth, useAuth } from '@/hooks/useAuth';
import { usePlan }          from '@/hooks/usePlan';
import type { ThemeConfig } from '@neuraldash/types';
import { RotateCcw, Sun, Moon, Zap, Crown, Check } from 'lucide-react';
import toast                from 'react-hot-toast';
import {
  FeatureLock,
  PlanBadge,
  UsageBar,
  useUpgradeModal,
} from '@/components/plan/PlanUI';

// ─── Color fields ─────────────────────────────────────────────────────────────
const COLOR_FIELDS: Array<{ key: keyof ThemeConfig; label: string; description: string }> = [
  { key: 'primary',    label: 'Primary',    description: 'Brand color, buttons, active states' },
  { key: 'secondary',  label: 'Secondary',  description: 'Charts accent color #2' },
  { key: 'accent',     label: 'Accent',     description: 'Highlights, CTAs, alerts' },
  { key: 'background', label: 'Background', description: 'Canvas and page background' },
  { key: 'panel',      label: 'Panel',      description: 'Sidebar, cards, modals' },
  { key: 'text',       label: 'Text',       description: 'Primary text color' },
  { key: 'textMuted',  label: 'Muted text', description: 'Secondary labels, placeholders' },
];

// ─── Preset themes ────────────────────────────────────────────────────────────
const PRESET_THEMES: Array<{ name: string; values: Partial<ThemeConfig> }> = [
  { name: 'NeuralDash Dark', values: { primary: '#7B3FF2', secondary: '#00E5FF', accent: '#FF2E88', background: '#07070E', panel: '#0F0F1A', text: '#EAEAF0', textMuted: '#6B7280' } },
  { name: 'Ocean Blue',      values: { primary: '#0EA5E9', secondary: '#38BDF8', accent: '#F59E0B', background: '#030711', panel: '#0C1628', text: '#E2F0FF', textMuted: '#64748B' } },
  { name: 'Emerald',         values: { primary: '#10B981', secondary: '#34D399', accent: '#F97316', background: '#020D09', panel: '#071A10', text: '#ECFDF5', textMuted: '#6B7280' } },
  { name: 'Rose Gold',       values: { primary: '#F43F5E', secondary: '#FB7185', accent: '#FBBF24', background: '#0A0508', panel: '#180D12', text: '#FFF1F2', textMuted: '#9F6B7A' } },
  { name: 'Slate Light',     values: { primary: '#6B2FE2', secondary: '#0088AA', accent: '#E01878', background: '#F4F4F8', panel: '#FFFFFF', text: '#0F0F1A', textMuted: '#6B7280'  } },
];

// ─── Plan feature list ────────────────────────────────────────────────────────
const PRO_PERKS = [
  'Unlimited dashboards (free: 3)',
  'Unlimited datasets (free: 3)',
  'PDF export (free: PNG only)',
  'Public dashboard sharing',
  'Custom theme colors',
  'Premium templates',
];

type Section = 'theme' | 'account' | 'billing' | 'notifications';

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  useRequireAuth();

  const { theme, setThemeValue, resetTheme, mode, toggleMode } = useThemeStore();
  const [activeSection, setActiveSection] = useState<Section>('theme');

  const applyPreset = (preset: typeof PRESET_THEMES[0]) => {
    Object.entries(preset.values).forEach(([k, v]) =>
      setThemeValue(k as keyof ThemeConfig, v as string)
    );
    const isLight = /^#[EFef]|^#[Ff]/.test(preset.values.background ?? '');
    if (isLight  && mode !== 'light') toggleMode();
    if (!isLight && mode !== 'dark')  toggleMode();
    toast.success(`Preset "${preset.name}" applied`);
  };

  const SECTIONS: Array<{ id: Section; label: string }> = [
    { id: 'theme',         label: 'Theme'         },
    { id: 'account',       label: 'Account'       },
    { id: 'billing',       label: 'Plan & Billing' },
    { id: 'notifications', label: 'Notifications' },
  ];

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 nd-page-content">

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <h1
              className="font-display font-bold text-2xl mb-1"
              style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
            >
              Settings
            </h1>
            <p className="text-sm" style={{ color: 'var(--nd-muted)' }}>
              Manage your workspace preferences and account
            </p>
          </motion.div>

          {/* Section tabs */}
          <div className="flex flex-wrap gap-1 mt-8 mb-8">
            {SECTIONS.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setActiveSection(id)}
                className="px-4 py-2 rounded-lg text-sm font-medium transition-all"
                style={{
                  background:  activeSection === id ? 'var(--nd-primary-dim)' : 'transparent',
                  color:       activeSection === id ? 'var(--nd-primary)' : 'var(--nd-muted)',
                  border:      '1px solid',
                  borderColor: activeSection === id ? 'var(--nd-primary)' : 'var(--nd-border)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* ── Theme section ─────────────────────────────────────────────── */}
          {activeSection === 'theme' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">

              {/* Color mode */}
              <div className="nd-card p-5">
                <h2 className="font-semibold mb-3" style={{ color: 'var(--nd-text)' }}>
                  Color mode
                </h2>
                <div className="flex gap-3">
                  {(['dark', 'light'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => { if (mode !== m) toggleMode(); }}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all"
                      style={{
                        background:  mode === m ? 'var(--nd-primary-dim)' : 'var(--nd-panel-2)',
                        border:      `1px solid ${mode === m ? 'var(--nd-primary)' : 'var(--nd-border)'}`,
                        color:       mode === m ? 'var(--nd-primary)' : 'var(--nd-muted)',
                      }}
                    >
                      {m === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme presets */}
              <div className="nd-card p-5">
                <h2 className="font-semibold mb-3" style={{ color: 'var(--nd-text)' }}>
                  Theme presets
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {PRESET_THEMES.map((preset) => (
                    <button
                      key={preset.name}
                      onClick={() => applyPreset(preset)}
                      className="p-3 rounded-xl text-left transition-all hover:scale-[1.02]"
                      style={{
                        background: preset.values.panel ?? 'var(--nd-panel-2)',
                        border: `1px solid ${(preset.values.primary ?? '#888')}30`,
                      }}
                    >
                      <div className="flex gap-1 mb-2">
                        {(['primary', 'secondary', 'accent'] as const).map((k) => (
                          <div key={k} className="w-5 h-5 rounded-full"
                            style={{ background: preset.values[k] ?? '#888' }} />
                        ))}
                      </div>
                      <p className="text-xs font-semibold"
                        style={{ color: preset.values.text ?? 'var(--nd-text)' }}>
                        {preset.name}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom colors — gated for free users */}
              <div className="nd-card p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-semibold" style={{ color: 'var(--nd-text)' }}>
                      Custom colors
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--nd-muted)' }}>
                      Fine-tune every color token in your workspace
                    </p>
                  </div>
                  <button
                    onClick={() => { resetTheme(); toast.success('Theme reset to default'); }}
                    className="nd-btn-ghost text-xs gap-1"
                  >
                    <RotateCcw size={12} /> Reset
                  </button>
                </div>

                <FeatureLock feature="customThemes" label="Custom color themes">
                  <div className="space-y-4">
                    {COLOR_FIELDS.map((field) => {
                      const currentVal = (theme[field.key] as string) ?? '#888888';
                      return (
                        <div key={field.key} className="flex items-center gap-4">
                          <div
                            className="w-10 h-10 rounded-xl flex-none shadow-lg cursor-pointer border-2"
                            style={{ background: currentVal, borderColor: 'var(--nd-border)' }}
                            onClick={() => document.getElementById(`color-${field.key}`)?.click()}
                          />
                          <input
                            id={`color-${field.key}`}
                            type="color"
                            value={currentVal}
                            onChange={(e) => setThemeValue(field.key, e.target.value)}
                            className="sr-only"
                          />
                          <div className="flex-1">
                            <p className="text-sm font-medium" style={{ color: 'var(--nd-text)' }}>
                              {field.label}
                            </p>
                            <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
                              {field.description}
                            </p>
                          </div>
                          <input
                            className="nd-input w-28 text-xs font-mono"
                            value={currentVal}
                            onChange={(e) => setThemeValue(field.key, e.target.value)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </FeatureLock>
              </div>
            </motion.div>
          )}

          {/* ── Account section ───────────────────────────────────────────── */}
          {activeSection === 'account' && <AccountSection />}

          {/* ── Billing section ───────────────────────────────────────────── */}
          {activeSection === 'billing' && <BillingSection />}

          {/* ── Notifications section ─────────────────────────────────────── */}
          {activeSection === 'notifications' && (
            <div className="nd-card p-10 text-center">
              <p className="text-sm" style={{ color: 'var(--nd-muted)' }}>
                Notification preferences — coming soon
              </p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// ─── Account section ──────────────────────────────────────────────────────────
function AccountSection() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="nd-card p-6 space-y-5">
        <h2 className="font-semibold" style={{ color: 'var(--nd-text)' }}>Account info</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <p className="text-xs mb-1" style={{ color: 'var(--nd-muted)' }}>Name</p>
            <p className="text-sm font-medium" style={{ color: 'var(--nd-text)' }}>{user.name}</p>
          </div>
          <div>
            <p className="text-xs mb-1" style={{ color: 'var(--nd-muted)' }}>Email</p>
            <p className="text-sm font-medium" style={{ color: 'var(--nd-text)' }}>{user.email}</p>
          </div>
          <div>
            <p className="text-xs mb-1" style={{ color: 'var(--nd-muted)' }}>Plan</p>
            <PlanBadge />
          </div>
          <div>
            <p className="text-xs mb-1" style={{ color: 'var(--nd-muted)' }}>Member since</p>
            <p className="text-sm font-medium" style={{ color: 'var(--nd-text)' }}>
              {new Date(user.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Billing section ──────────────────────────────────────────────────────────
function BillingSection() {
  const { plan, limits, usage, isPro } = usePlan();
  const { open: openUpgrade }          = useUpgradeModal();

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">

      {/* Current plan card */}
      <div
        className="nd-card p-6 overflow-hidden relative"
        style={isPro ? {
          border: '1px solid color-mix(in srgb, var(--nd-primary) 40%, transparent)',
          background: 'color-mix(in srgb, var(--nd-primary) 5%, var(--nd-panel))',
        } : undefined}
      >
        {isPro && (
          <div
            className="absolute top-0 right-0 px-3 py-1 text-xs font-bold text-white rounded-bl-lg"
            style={{ background: 'linear-gradient(90deg, var(--nd-primary), var(--nd-accent))' }}
          >
            ACTIVE
          </div>
        )}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
                {isPro ? 'Pro Plan' : 'Free Plan'}
              </h2>
              <PlanBadge />
            </div>
            <p className="text-sm" style={{ color: 'var(--nd-muted)' }}>
              {isPro
                ? 'Unlimited access to all features'
                : 'Limited to 3 dashboards and 3 datasets'}
            </p>
          </div>
        </div>

        {/* Usage meters */}
        <div className="space-y-4 mb-5">
          <h3 className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--nd-muted)' }}>
            Usage
          </h3>
          <UsageBar label="Dashboards" used={usage.dashboards} max={limits.maxDashboards} />
          <UsageBar label="Datasets"   used={usage.datasets}   max={limits.maxDatasets}   />
        </div>

        {/* Upgrade CTA for free users */}
        {!isPro && (
          <button
            onClick={() => openUpgrade()}
            className="nd-btn-primary w-full justify-center py-2.5 font-bold"
            style={{ boxShadow: '0 0 20px color-mix(in srgb, var(--nd-primary) 35%, transparent)' }}
          >
            <Zap size={15} /> Upgrade to Pro
          </button>
        )}
      </div>

      {/* Pro features list */}
      <div className="nd-card p-6">
        <h3 className="font-semibold mb-4" style={{ color: 'var(--nd-text)' }}>
          {isPro ? 'Your Pro features' : 'What you get with Pro'}
        </h3>
        <div className="space-y-3">
          {PRO_PERKS.map((perk) => (
            <div key={perk} className="flex items-center gap-3">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center flex-none"
                style={{ background: isPro ? 'var(--nd-success)' : 'var(--nd-primary-dim)' }}
              >
                <Check size={11} style={{ color: isPro ? '#fff' : 'var(--nd-primary)' }} />
              </div>
              <p className="text-sm" style={{ color: 'var(--nd-text)' }}>{perk}</p>
            </div>
          ))}
        </div>
        {!isPro && (
          <p className="text-xs mt-5 text-center" style={{ color: 'var(--nd-muted)' }}>
            Payment integration coming soon. Click Upgrade and we'll reach out.
          </p>
        )}
      </div>

      {/* Billing placeholder for Pro */}
      {isPro && (
        <div className="nd-card p-6">
          <h3 className="font-semibold mb-2" style={{ color: 'var(--nd-text)' }}>Billing</h3>
          <p className="text-sm" style={{ color: 'var(--nd-muted)' }}>
            Billing management will be available here once payment integration is configured.
            Contact <strong style={{ color: 'var(--nd-text)' }}>support@neuraldash.io</strong> for plan changes.
          </p>
        </div>
      )}
    </motion.div>
  );
}
