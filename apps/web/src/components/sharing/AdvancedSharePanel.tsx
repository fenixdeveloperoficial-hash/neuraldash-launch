'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe, Lock, Link, Code2, QrCode, Settings2,
  Copy, Check, X, Loader2, Eye, RefreshCw,
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { dashboardsApi } from '@/lib/api';
import { useDashboardStore } from '@/stores';
import { generateShareUrl } from '@/lib/utils';

type ShareTab = 'link' | 'embed' | 'qr' | 'settings';

const EMBED_THEMES = ['dark', 'light', 'transparent'] as const;
const EMBED_ZOOMS  = ['0.75', '1', '1.25', '1.5'] as const;

export function AdvancedSharePanel({ onClose }: { onClose: () => void }) {
  const { activeDashboard } = useDashboardStore();
  const qc                  = useQueryClient();

  const [tab,          setTab]          = useState<ShareTab>('link');
  const [copied,       setCopied]       = useState(false);
  const [embedTheme,   setEmbedTheme]   = useState<string>('dark');
  const [embedZoom,    setEmbedZoom]    = useState<string>('1');
  const [hideHeader,   setHideHeader]   = useState(false);
  const [hideFooter,   setHideFooter]   = useState(true);
  const [primaryColor, setPrimaryColor] = useState('');
  const [bgColor,      setBgColor]      = useState('');

  const shareToken = activeDashboard?.shareToken;
  const isPublic   = activeDashboard?.isPublic ?? false;

  // Build URLs
  const baseShareUrl = shareToken ? generateShareUrl(shareToken) : null;
  const embedUrl = shareToken
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/embed/${shareToken}` +
      `?theme=${embedTheme}&zoom=${embedZoom}` +
      (hideHeader    ? '&hideHeader=true'  : '') +
      (hideFooter    ? '&hideFooter=true'  : '') +
      (primaryColor  ? `&primary=${primaryColor.replace('#','')}` : '') +
      (bgColor       ? `&bg=${bgColor.replace('#','')}` : '')
    : null;

  const iframeCode = embedUrl
    ? `<iframe\n  src="${embedUrl}"\n  width="100%"\n  height="600"\n  frameborder="0"\n  allowfullscreen\n  title="${activeDashboard?.name ?? 'Dashboard'}"\n></iframe>`
    : null;

  // Mutations
  const shareMutation = useMutation({
    mutationFn: (pub: boolean) => dashboardsApi.share(activeDashboard!.id, pub),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard', activeDashboard?.id] });
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success(isPublic ? 'Dashboard made private' : 'Dashboard is now public');
    },
    onError: () => toast.error('Failed to update sharing'),
  });

  const copyText = useCallback((text: string, label = 'Copied!') => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(label);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  const TABS: Array<{ id: ShareTab; icon: React.ElementType; label: string }> = [
    { id: 'link',     icon: Link,     label: 'Link'     },
    { id: 'embed',    icon: Code2,    label: 'Embed'    },
    { id: 'qr',       icon: QrCode,   label: 'QR Code'  },
    { id: 'settings', icon: Settings2, label: 'Settings'},
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 flex-none"
        style={{ borderBottom: '1px solid var(--nd-border)' }}
      >
        <div>
          <h2 className="font-display font-bold text-base" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
            Share Dashboard
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--nd-muted)' }}>
            {activeDashboard?.name}
          </p>
        </div>
        <button onClick={onClose} className="nd-btn-ghost p-1.5"><X size={15} /></button>
      </div>

      {/* Public toggle */}
      <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--nd-border)' }}>
        <div
          className="flex items-center justify-between p-4 rounded-xl transition-all"
          style={{
            background: isPublic ? 'rgba(16,185,129,0.08)' : 'var(--nd-panel-2)',
            border: `1px solid ${isPublic ? 'var(--nd-success)' : 'var(--nd-border)'}`,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: isPublic ? 'rgba(16,185,129,0.15)' : 'var(--nd-border)' }}
            >
              {isPublic
                ? <Globe size={16} style={{ color: 'var(--nd-success)' }} />
                : <Lock  size={16} style={{ color: 'var(--nd-muted)'   }} />}
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>
                {isPublic ? 'Publicly shared' : 'Private dashboard'}
              </p>
              <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
                {isPublic
                  ? 'Anyone with the link can view'
                  : 'Only you can access this dashboard'}
              </p>
            </div>
          </div>
          <button
            onClick={() => shareMutation.mutate(!isPublic)}
            disabled={shareMutation.isPending}
            className="relative w-12 h-6 rounded-full transition-all duration-300 flex-none"
            style={{ background: isPublic ? 'var(--nd-success)' : 'var(--nd-border)' }}
          >
            {shareMutation.isPending
              ? <Loader2 size={11} className="animate-spin absolute inset-0 m-auto text-white" />
              : (
                <span
                  className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-300"
                  style={{ left: isPublic ? '26px' : '4px' }}
                />
              )}
          </button>
        </div>
      </div>

      {/* Tab nav */}
      {isPublic && (
        <>
          <div
            className="flex items-center gap-1 px-4 py-2 flex-none"
            style={{ borderBottom: '1px solid var(--nd-border)' }}
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                style={{
                  background: tab === t.id ? 'var(--nd-primary-dim)' : 'transparent',
                  color:      tab === t.id ? 'var(--nd-primary)' : 'var(--nd-muted)',
                }}
              >
                <t.icon size={12} />
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto p-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                {/* LINK TAB */}
                {tab === 'link' && baseShareUrl && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
                        Share URL
                      </label>
                      <div className="flex gap-2">
                        <input
                          readOnly
                          className="nd-input flex-1 font-mono text-xs"
                          value={baseShareUrl}
                        />
                        <button
                          onClick={() => copyText(baseShareUrl, 'Link copied!')}
                          className="nd-btn-primary px-3 flex-none"
                        >
                          {copied ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>
                    </div>

                    {/* Preview button */}
                    <a
                      href={baseShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nd-btn-ghost w-full justify-center py-2.5 text-sm"
                      style={{ border: '1px solid var(--nd-border)' }}
                    >
                      <Eye size={14} /> Preview as viewer
                    </a>

                    {/* Share stats placeholder */}
                    <div
                      className="grid grid-cols-3 gap-3 p-3 rounded-xl"
                      style={{ background: 'var(--nd-panel-2)', border: '1px solid var(--nd-border)' }}
                    >
                      {[
                        { label: 'Views',   value: '—' },
                        { label: 'Embeds',  value: '—' },
                        { label: 'Exports', value: '—' },
                      ].map((s) => (
                        <div key={s.label} className="text-center">
                          <p className="text-lg font-bold" style={{ color: 'var(--nd-text)' }}>{s.value}</p>
                          <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>{s.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* EMBED TAB */}
                {tab === 'embed' && embedUrl && (
                  <div className="space-y-4">
                    {/* Theme selector */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Theme</label>
                      <div className="flex gap-2">
                        {EMBED_THEMES.map((t) => (
                          <button
                            key={t}
                            onClick={() => setEmbedTheme(t)}
                            className="flex-1 py-1.5 rounded-lg text-xs capitalize transition-all"
                            style={{
                              background: embedTheme === t ? 'var(--nd-primary-dim)' : 'var(--nd-panel-2)',
                              color:      embedTheme === t ? 'var(--nd-primary)' : 'var(--nd-muted)',
                              border:     `1px solid ${embedTheme === t ? 'var(--nd-primary)' : 'var(--nd-border)'}`,
                            }}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Zoom */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Zoom</label>
                      <div className="flex gap-2">
                        {EMBED_ZOOMS.map((z) => (
                          <button
                            key={z}
                            onClick={() => setEmbedZoom(z)}
                            className="flex-1 py-1.5 rounded-lg text-xs transition-all"
                            style={{
                              background: embedZoom === z ? 'var(--nd-primary-dim)' : 'var(--nd-panel-2)',
                              color:      embedZoom === z ? 'var(--nd-primary)' : 'var(--nd-muted)',
                              border:     `1px solid ${embedZoom === z ? 'var(--nd-primary)' : 'var(--nd-border)'}`,
                            }}
                          >
                            {parseFloat(z) * 100}%
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Options */}
                    <div className="space-y-2">
                      {[
                        { label: 'Hide header',  val: hideHeader, set: setHideHeader },
                        { label: 'Hide footer',  val: hideFooter, set: setHideFooter },
                      ].map(({ label, val, set }) => (
                        <div key={label} className="flex items-center justify-between">
                          <span className="text-xs" style={{ color: 'var(--nd-muted)' }}>{label}</span>
                          <button
                            onClick={() => set(!val)}
                            className="relative w-9 h-5 rounded-full transition-colors duration-200"
                            style={{ background: val ? 'var(--nd-primary)' : 'var(--nd-border)' }}
                          >
                            <span
                              className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200"
                              style={{ left: val ? '18px' : '2px' }}
                            />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Color overrides */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-xs" style={{ color: 'var(--nd-muted)' }}>Primary color</label>
                        <input
                          type="text"
                          className="nd-input text-xs font-mono"
                          placeholder="#7B3FF2"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs" style={{ color: 'var(--nd-muted)' }}>Background</label>
                        <input
                          type="text"
                          className="nd-input text-xs font-mono"
                          placeholder="#07070E"
                          value={bgColor}
                          onChange={(e) => setBgColor(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Iframe code */}
                    {iframeCode && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
                            Embed code
                          </label>
                          <button
                            onClick={() => copyText(iframeCode, 'Embed code copied!')}
                            className="nd-btn-ghost text-xs gap-1"
                          >
                            <Copy size={11} /> Copy
                          </button>
                        </div>
                        <textarea
                          readOnly
                          rows={5}
                          className="nd-input font-mono text-xs resize-none w-full"
                          value={iframeCode}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* QR CODE TAB */}
                {tab === 'qr' && baseShareUrl && (
                  <div className="flex flex-col items-center gap-4 py-4">
                    <div
                      className="w-48 h-48 rounded-2xl flex items-center justify-center"
                      style={{ background: 'white', padding: 12 }}
                    >
                      {/* QR code placeholder — in production use qrcode.react */}
                      <div className="text-center">
                        <div className="text-6xl mb-2">⬡</div>
                        <p className="text-xs text-gray-500">QR code</p>
                        <p className="text-xs text-gray-400">Install qrcode.react</p>
                      </div>
                    </div>
                    <p className="text-xs text-center" style={{ color: 'var(--nd-muted)' }}>
                      Scan to open the dashboard on any device
                    </p>
                    <button
                      onClick={() => copyText(baseShareUrl, 'Link copied!')}
                      className="nd-btn-ghost text-xs gap-1"
                    >
                      <Copy size={11} /> Copy link instead
                    </button>
                  </div>
                )}

                {/* SETTINGS TAB */}
                {tab === 'settings' && (
                  <div className="space-y-4">
                    <div
                      className="p-4 rounded-xl"
                      style={{ background: 'var(--nd-panel-2)', border: '1px solid var(--nd-border)' }}
                    >
                      <p className="text-xs font-semibold mb-3" style={{ color: 'var(--nd-text)' }}>
                        Access control
                      </p>
                      <div className="space-y-3">
                        {[
                          { label: 'Allow CSV export',  description: 'Viewers can export data', enabled: true  },
                          { label: 'Allow PNG export',   description: 'Viewers can screenshot', enabled: true  },
                          { label: 'Show data source',  description: 'Show dataset names',      enabled: false },
                          { label: 'Allow drill-down',  description: 'Click charts for details',enabled: true  },
                        ].map((opt) => (
                          <div key={opt.label} className="flex items-start gap-3">
                            <div
                              className="w-4 h-4 rounded mt-0.5 flex items-center justify-center flex-none"
                              style={{ background: opt.enabled ? 'var(--nd-primary)' : 'var(--nd-border)' }}
                            >
                              {opt.enabled && <Check size={9} color="white" strokeWidth={3} />}
                            </div>
                            <div>
                              <p className="text-xs font-medium" style={{ color: 'var(--nd-text)' }}>{opt.label}</p>
                              <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>{opt.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Revoke access */}
                    <button
                      onClick={() => shareMutation.mutate(false)}
                      className="w-full py-2.5 rounded-xl text-xs font-semibold transition-all"
                      style={{
                        background: 'rgba(239,68,68,0.08)',
                        border:     '1px solid rgba(239,68,68,0.3)',
                        color:      'var(--nd-danger)',
                      }}
                    >
                      <RefreshCw size={12} className="inline mr-1" />
                      Revoke all access
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </>
      )}

      {/* Disabled state when private */}
      {!isPublic && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-8 text-center">
          <Lock size={28} style={{ color: 'var(--nd-muted)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>
            Dashboard is private
          </p>
          <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
            Toggle the switch above to generate a public share link, embed code, and QR code.
          </p>
        </div>
      )}
    </div>
  );
}
