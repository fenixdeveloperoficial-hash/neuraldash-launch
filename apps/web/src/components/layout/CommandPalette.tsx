'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Search, LayoutDashboard, Database, Settings, ArrowRight } from 'lucide-react';
import { useUIStore } from '@/stores';
import { useQuery } from '@tanstack/react-query';
import { dashboardsApi, datasetsApi } from '@/lib/api';
import { useRouter } from 'next/navigation';

interface CommandItem {
  id:      string;
  label:   string;
  subtitle?: string;
  icon:    React.ElementType;
  action:  () => void;
  category: string;
}

export function CommandPalette() {
  const { closeCommandPalette } = useUIStore();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router   = useRouter();

  const { data: dashboards = [] } = useQuery({ queryKey: ['dashboards'], queryFn: dashboardsApi.list });
  const { data: datasets   = [] } = useQuery({ queryKey: ['datasets'],   queryFn: datasetsApi.list });

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCommandPalette();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closeCommandPalette]);

  const items: CommandItem[] = [
    ...dashboards.map((d) => ({
      id:       d.id,
      label:    d.name,
      subtitle: d.description ?? 'Dashboard',
      icon:     LayoutDashboard,
      category: 'Dashboards',
      action:   () => { router.push(`/dashboard/${d.id}`); closeCommandPalette(); },
    })),
    ...datasets.map((d) => ({
      id:       d.id,
      label:    d.name,
      subtitle: `${d.rowCount} rows`,
      icon:     Database,
      category: 'Datasets',
      action:   () => { router.push(`/datasets/${d.id}`); closeCommandPalette(); },
    })),
    {
      id: 'settings', label: 'Settings', subtitle: 'Theme, account', icon: Settings, category: 'Pages',
      action: () => { router.push('/settings'); closeCommandPalette(); },
    },
  ];

  const filtered = query
    ? items.filter((i) => i.label.toLowerCase().includes(query.toLowerCase()))
    : items;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected((s) => Math.min(s + 1, filtered.length - 1)); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
    if (e.key === 'Enter')     { filtered[selected]?.action(); }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-24"
      style={{ background: 'var(--nd-overlay)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) closeCommandPalette(); }}
    >
      <motion.div
        className="nd-card w-full max-w-lg overflow-hidden"
        initial={{ scale: 0.96, y: -12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: -12 }}
        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
        style={{ maxHeight: '60vh' }}
      >
        {/* Input */}
        <div
          className="flex items-center gap-3 px-4 py-3"
          style={{ borderBottom: '1px solid var(--nd-border)' }}
        >
          <Search size={16} style={{ color: 'var(--nd-muted)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelected(0); }}
            onKeyDown={onKeyDown}
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: 'var(--nd-text)' }}
            placeholder="Search dashboards, datasets, pages…"
          />
          <kbd className="text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--nd-border)', color: 'var(--nd-muted)' }}>ESC</kbd>
        </div>

        {/* Results */}
        <div className="overflow-y-auto" style={{ maxHeight: 'calc(60vh - 56px)' }}>
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm" style={{ color: 'var(--nd-muted)' }}>
              No results for &ldquo;{query}&rdquo;
            </div>
          ) : (
            (() => {
              const grouped = filtered.reduce((acc, item) => {
                (acc[item.category] ??= []).push(item);
                return acc;
              }, {} as Record<string, CommandItem[]>);
              let globalIdx = 0;
              return Object.entries(grouped).map(([cat, catItems]) => (
                <div key={cat}>
                  <p className="px-4 py-2 text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--nd-muted)' }}>
                    {cat}
                  </p>
                  {catItems.map((item) => {
                    const idx  = globalIdx++;
                    const isSel = idx === selected;
                    return (
                      <button
                        key={item.id}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                        style={{
                          background: isSel ? 'var(--nd-primary-dim)' : 'transparent',
                          color:      isSel ? 'var(--nd-text)' : 'var(--nd-text)',
                        }}
                        onClick={item.action}
                        onMouseEnter={() => setSelected(idx)}
                      >
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center flex-none"
                          style={{ background: isSel ? 'var(--nd-primary)' : 'var(--nd-panel-2)' }}
                        >
                          <item.icon size={14} style={{ color: isSel ? '#fff' : 'var(--nd-muted)' }} />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="font-medium">{item.label}</p>
                          {item.subtitle && (
                            <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>{item.subtitle}</p>
                          )}
                        </div>
                        {isSel && <ArrowRight size={14} style={{ color: 'var(--nd-primary)' }} />}
                      </button>
                    );
                  })}
                </div>
              ));
            })()
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
