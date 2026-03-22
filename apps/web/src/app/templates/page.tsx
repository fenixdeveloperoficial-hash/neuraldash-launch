'use client';

import { useState }   from 'react';
import { useRouter }  from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Sparkles, BarChart2, ShoppingCart,
         TrendingUp, DollarSign, Zap, X, Lock } from 'lucide-react';
import toast from 'react-hot-toast';

import { AppShell }     from '@/components/layout/AppShell';
import { templatesApi } from '@/lib/api';
import { usePlan }      from '@/hooks/usePlan';
import { useUpgradeModal } from '@/components/plan/PlanUI';
import type { Template } from '@neuraldash/types';

const CATEGORY_META: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  startup:   { icon: Zap,        color: '#7B3FF2', label: 'Startup'    },
  marketing: { icon: TrendingUp, color: '#00E5FF', label: 'Marketing'  },
  saas:      { icon: Sparkles,   color: '#FF2E88', label: 'SaaS'       },
  ecommerce: { icon: ShoppingCart,color: '#10B981', label: 'Ecommerce' },
  finance:   { icon: DollarSign, color: '#F59E0B', label: 'Finance'    },
};

export default function TemplatesPage() {
  const router  = useRouter();
  const qc      = useQueryClient();
  const { canFeature } = usePlan();
  const { open: openUpgrade } = useUpgradeModal();
  const [search,      setSearch]      = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [applyModal, setApplyModal]   = useState<Template | null>(null);
  const [applyName,  setApplyName]    = useState('');

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['templates'],
    queryFn:  templatesApi.list,
  });

  const applyMutation = useMutation({
    mutationFn: () => templatesApi.apply(applyModal!.id, applyName || applyModal!.name),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success(`Dashboard "${d.name}" created from template`);
      router.push(`/dashboard/${d.id}`);
    },
    onError: () => toast.error('Failed to apply template'),
  });

  const categories = ['all', ...Array.from(new Set(templates.map((t) => t.category)))];

  const filtered = templates.filter((t) => {
    const matchSearch   = !search || t.name.toLowerCase().includes(search.toLowerCase());
    const matchCategory = activeCategory === 'all' || t.category === activeCategory;
    return matchSearch && matchCategory;
  });

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 nd-page-content">

          {/* Header */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <h1
              className="font-display font-bold text-2xl mb-1"
              style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
            >
              Templates
            </h1>
            <p className="text-sm" style={{ color: 'var(--nd-muted)' }}>
              Start with a pre-built dashboard layout and connect your own data
            </p>
          </motion.div>

          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-3 mt-6 mb-6 sm:mt-8 sm:mb-8">
            {/* Search */}
            <div className="relative flex-1 max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--nd-muted)' }} />
              <input
                className="nd-input pl-9"
                placeholder="Search templates…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Category pills */}
            <div className="flex items-center gap-2 flex-wrap">
              {categories.map((cat) => {
                const meta = CATEGORY_META[cat];
                const Icon = meta?.icon;
                return (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                    style={{
                      background:  activeCategory === cat ? (meta?.color ?? 'var(--nd-primary)') + '25' : 'var(--nd-panel-2)',
                      color:       activeCategory === cat ? (meta?.color ?? 'var(--nd-primary)') : 'var(--nd-muted)',
                      border:      `1px solid ${activeCategory === cat ? (meta?.color ?? 'var(--nd-primary)') + '60' : 'var(--nd-border)'}`,
                    }}
                  >
                    {Icon && <Icon size={11} />}
                    {cat === 'all' ? 'All' : (meta?.label ?? cat)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="nd-skeleton h-64 rounded-xl" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20" style={{ color: 'var(--nd-muted)' }}>
              <p className="text-4xl mb-4">🔍</p>
              <p className="font-semibold" style={{ color: 'var(--nd-text)' }}>No templates found</p>
              <p className="text-sm mt-1">Try a different search or category</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((template, i) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  delay={i * 0.05}
                  isLocked={!template.isFeatured && !canFeature('premiumTemplates')}
                  onUse={() => {
                    if (!template.isFeatured && !canFeature('premiumTemplates')) {
                      openUpgrade('Premium templates require a Pro plan.');
                      return;
                    }
                    setApplyName(template.name);
                    setApplyModal(template);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Apply modal */}
      <AnimatePresence>
        {applyModal && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: 'var(--nd-overlay)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => { if (e.target === e.currentTarget) setApplyModal(null); }}
          >
            <motion.div
              className="nd-card w-full max-w-md p-6"
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="font-display font-bold text-lg" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
                    Use Template
                  </h2>
                  <p className="text-sm mt-0.5" style={{ color: 'var(--nd-muted)' }}>
                    Create a new dashboard from <strong style={{ color: 'var(--nd-text)' }}>{applyModal.name}</strong>
                  </p>
                </div>
                <button onClick={() => setApplyModal(null)} className="nd-btn-ghost p-1.5">
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
                  Dashboard name
                </label>
                <input
                  autoFocus
                  className="nd-input"
                  value={applyName}
                  onChange={(e) => setApplyName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') applyMutation.mutate(); }}
                  placeholder={applyModal.name}
                />
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setApplyModal(null)}
                  className="nd-btn-ghost flex-1 justify-center py-2"
                >
                  Cancel
                </button>
                <button
                  onClick={() => applyMutation.mutate()}
                  disabled={applyMutation.isPending}
                  className="nd-btn-primary flex-1 justify-center py-2"
                >
                  {applyMutation.isPending ? 'Creating…' : 'Create Dashboard'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}

// ─── Template Card ────────────────────────────────────────────────────────────
function TemplateCard({
  template, delay, onUse, isLocked = false,
}: {
  template:  Template;
  delay:     number;
  onUse:     () => void;
  isLocked?: boolean;
}) {
  const meta  = CATEGORY_META[template.category];
  const Icon  = meta?.icon ?? BarChart2;
  const color = meta?.color ?? 'var(--nd-primary)';

  // Count widgets in template
  const widgetCount = (template.config as { widgets?: unknown[] })?.widgets?.length ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="nd-card overflow-hidden group flex flex-col"
    >
      {/* Preview area */}
      <div
        className="h-40 relative flex items-center justify-center overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${color}15, ${color}05)` }}
      >
        {/* Fake widget tiles */}
        <div className="absolute inset-4 grid grid-cols-3 grid-rows-2 gap-2 opacity-60">
          {[...Array(Math.min(widgetCount, 6))].map((_, i) => (
            <div
              key={i}
              className={`rounded-lg ${i === 0 ? 'col-span-2' : ''}`}
              style={{ background: color + '30', border: `1px solid ${color}20` }}
            />
          ))}
        </div>

        {/* Category icon */}
        <div
          className="relative z-10 w-12 h-12 rounded-xl flex items-center justify-center shadow-lg"
          style={{ background: color + '25', border: `1px solid ${color}40` }}
        >
          <Icon size={22} style={{ color }} />
        </div>

        {/* Featured badge — only show when not locked */}
        {template.isFeatured && !isLocked && (
          <div className="absolute top-3 left-3">
            <span
              className="nd-badge text-xs font-semibold"
              style={{ background: color + '25', color }}
            >
              ✦ Featured
            </span>
          </div>
        )}

        {/* PRO badge — shown on locked non-featured templates */}
        {isLocked && (
          <div className="absolute top-3 left-3">
            <span
              className="nd-badge text-xs font-bold"
              style={{ background: 'var(--nd-primary-dim)', color: 'var(--nd-primary)' }}
            >
              <Lock size={9} /> PRO
            </span>
          </div>
        )}

        {/* Widget count */}
        <div className="absolute top-3 right-3">
          <span className="nd-badge nd-badge-primary text-xs">
            {widgetCount} widgets
          </span>
        </div>
      </div>

      {/* Info */}
      <div className="p-5 flex flex-col flex-1">
        <p
          className="font-display font-bold text-sm mb-1"
          style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
        >
          {template.name}
        </p>
        <p className="text-xs leading-snug flex-1" style={{ color: 'var(--nd-muted)' }}>
          {template.description ?? 'Start with a pre-built dashboard layout.'}
        </p>

        {/* Tags */}
        {template.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-3">
            {template.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="nd-badge nd-badge-primary text-xs">
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Use / Upgrade button */}
        <button
          onClick={onUse}
          className={`w-full justify-center mt-4 py-2 text-sm flex items-center gap-1.5
                      opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0
                      transition-all duration-200
                      ${isLocked ? 'nd-btn-ghost' : 'nd-btn-primary'}`}
          style={isLocked ? { border: '1px solid var(--nd-border)' } : undefined}
        >
          {isLocked
            ? <><Lock size={12} /> Pro Only</>
            : 'Use Template'}
        </button>
      </div>
    </motion.div>
  );
}
