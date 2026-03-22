'use client';

import { useState } from 'react';
import { motion }   from 'framer-motion';
import { X, Copy, Check, Globe, Lock, Download, Loader2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { dashboardsApi, exportsApi } from '@/lib/api';
import { generateShareUrl }          from '@/lib/utils';
import { useDashboardStore }         from '@/stores';
import type { ExportFormat }         from '@neuraldash/types';

// ─── SHARE MODAL ─────────────────────────────────────────────────────────────
export function ShareModal({ onClose }: { onClose: () => void }) {
  const { activeDashboard } = useDashboardStore();
  const qc                  = useQueryClient();
  const [copied, setCopied] = useState(false);

  const shareUrl = activeDashboard?.shareToken
    ? generateShareUrl(activeDashboard.shareToken)
    : null;

  const shareMutation = useMutation({
    mutationFn: (isPublic: boolean) =>
      dashboardsApi.share(activeDashboard!.id, isPublic),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard', activeDashboard?.id] });
      toast.success('Share settings updated');
    },
    onError: () => toast.error('Failed to update share settings'),
  });

  const copyUrl = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Link copied!');
  };

  const embedCode = shareUrl
    ? `<iframe src="${shareUrl}" width="100%" height="600" frameborder="0"></iframe>`
    : '';

  return (
    <ModalShell title="Share Dashboard" onClose={onClose}>
      <div className="space-y-5">
        {/* Visibility toggle */}
        <div
          className="flex items-center justify-between p-4 rounded-xl"
          style={{ background: 'var(--nd-panel-2)', border: '1px solid var(--nd-border)' }}
        >
          <div className="flex items-center gap-3">
            {activeDashboard?.isPublic
              ? <Globe size={18} style={{ color: 'var(--nd-success)' }} />
              : <Lock  size={18} style={{ color: 'var(--nd-muted)' }} />}
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>
                {activeDashboard?.isPublic ? 'Public' : 'Private'}
              </p>
              <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
                {activeDashboard?.isPublic
                  ? 'Anyone with the link can view'
                  : 'Only you can access this dashboard'}
              </p>
            </div>
          </div>
          <button
            onClick={() => shareMutation.mutate(!activeDashboard?.isPublic)}
            disabled={shareMutation.isPending}
            className="relative w-11 h-6 rounded-full transition-colors duration-300"
            style={{
              background: activeDashboard?.isPublic ? 'var(--nd-primary)' : 'var(--nd-border)',
            }}
          >
            <span
              className="absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform duration-300"
              style={{ left: activeDashboard?.isPublic ? '24px' : '4px' }}
            />
          </button>
        </div>

        {/* Share link */}
        {activeDashboard?.isPublic && shareUrl && (
          <div className="space-y-2">
            <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Share link</label>
            <div className="flex gap-2">
              <input
                readOnly
                className="nd-input flex-1 font-mono text-xs"
                value={shareUrl}
              />
              <button onClick={copyUrl} className="nd-btn-primary px-3">
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>
        )}

        {/* Embed code */}
        {activeDashboard?.isPublic && embedCode && (
          <div className="space-y-2">
            <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Embed code</label>
            <textarea
              readOnly
              rows={3}
              className="nd-input font-mono text-xs resize-none"
              value={embedCode}
            />
            <button
              onClick={() => { navigator.clipboard.writeText(embedCode); toast.success('Embed code copied!'); }}
              className="nd-btn-ghost text-xs gap-1"
            >
              <Copy size={11} /> Copy embed code
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

// ─── EXPORT MODAL ─────────────────────────────────────────────────────────────
const EXPORT_FORMATS: Array<{ format: ExportFormat; label: string; description: string; icon: string }> = [
  { format: 'png',  label: 'PNG Image',   description: 'High-resolution screenshot of the dashboard', icon: '🖼' },
  { format: 'pdf',  label: 'PDF Document',description: 'Print-ready PDF version',                     icon: '📄' },
  { format: 'csv',  label: 'CSV Data',    description: 'Export all connected dataset data',            icon: '📊' },
  { format: 'json', label: 'JSON Config', description: 'Full dashboard configuration for backup',      icon: '{ }' },
];

export function ExportModal({ onClose }: { onClose: () => void }) {
  const { activeDashboard } = useDashboardStore();
  const [activeJob, setActiveJob] = useState<string | null>(null);
  const [done,      setDone]      = useState<ExportFormat | null>(null);

  const exportMutation = useMutation({
    mutationFn: (format: ExportFormat) =>
      exportsApi.create(activeDashboard!.id, format),
    onSuccess: (job) => {
      setActiveJob(job.id);
      if (job.status === 'done') {
        setDone(job.format);
        toast.success(`${job.format.toUpperCase()} export ready`);
        // For JSON, offer download inline
        if (job.format === 'json' && (job as { payload?: unknown }).payload) {
          const blob = new Blob([JSON.stringify((job as { payload: unknown }).payload, null, 2)], { type: 'application/json' });
          const url  = URL.createObjectURL(blob);
          const a    = document.createElement('a');
          a.href     = url;
          a.download = `${activeDashboard?.name ?? 'dashboard'}.json`;
          a.click();
        }
      }
    },
    onError: () => toast.error('Export failed'),
  });

  return (
    <ModalShell title="Export Dashboard" onClose={onClose}>
      <div className="space-y-3">
        {EXPORT_FORMATS.map(({ format, label, description, icon }) => {
          const isLoading = exportMutation.isPending && exportMutation.variables === format;
          const isDone    = done === format;

          return (
            <button
              key={format}
              onClick={() => exportMutation.mutate(format)}
              disabled={exportMutation.isPending}
              className="w-full flex items-center gap-4 p-4 rounded-xl text-left transition-all hover:scale-[1.01]"
              style={{
                background:  isDone ? 'rgba(16,185,129,0.1)' : 'var(--nd-panel-2)',
                border:      `1px solid ${isDone ? 'var(--nd-success)' : 'var(--nd-border)'}`,
              }}
            >
              <span className="text-2xl flex-none">{icon}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>{label}</p>
                <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>{description}</p>
              </div>
              <div className="flex-none">
                {isLoading ? (
                  <Loader2 size={16} className="animate-spin" style={{ color: 'var(--nd-primary)' }} />
                ) : isDone ? (
                  <Check size={16} style={{ color: 'var(--nd-success)' }} />
                ) : (
                  <Download size={16} style={{ color: 'var(--nd-muted)' }} />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

// ─── Modal Shell ──────────────────────────────────────────────────────────────
function ModalShell({
  title, onClose, children,
}: {
  title:    string;
  onClose:  () => void;
  children: React.ReactNode;
}) {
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
        className="nd-card w-full max-w-md overflow-hidden"
        initial={{ scale: 0.95, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: '1px solid var(--nd-border)' }}
        >
          <h2 className="font-display font-bold text-base" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
            {title}
          </h2>
          <button onClick={onClose} className="nd-btn-ghost p-1.5">
            <X size={15} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </motion.div>
    </motion.div>
  );
}
