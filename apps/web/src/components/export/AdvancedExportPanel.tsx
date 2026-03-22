'use client';

import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence }        from 'framer-motion';
import {
  Image, FileText, Table2, Braces, Download,
  Loader2, Check, X, Settings, Lock,
} from 'lucide-react';
import { useDashboardStore } from '@/stores';
import { datasetsApi }       from '@/lib/api';
import Papa                  from 'papaparse';
import toast                 from 'react-hot-toast';
import type { ExportFormat } from '@neuraldash/types';
import { usePlan }           from '@/hooks/usePlan';
import { useUpgradeModal }   from '@/components/plan/PlanUI';

// ─── Export option config ─────────────────────────────────────────────────────
const EXPORT_OPTIONS = [
  {
    format:      'png' as ExportFormat,
    icon:        Image,
    label:       'PNG Image',
    description: 'High-resolution screenshot of your dashboard',
    color:       '#7B3FF2',
    size:        '~2–5 MB',
  },
  {
    format:      'pdf' as ExportFormat,
    icon:        FileText,
    label:       'PDF Report',
    description: 'Print-ready document with all widgets',
    color:       '#FF2E88',
    size:        '~1–3 MB',
  },
  {
    format:      'csv' as ExportFormat,
    icon:        Table2,
    label:       'CSV Data',
    description: 'Export all connected datasets as CSV files',
    color:       '#10B981',
    size:        'Varies',
  },
  {
    format:      'json' as ExportFormat,
    icon:        Braces,
    label:       'JSON Config',
    description: 'Full dashboard configuration for backup or migration',
    color:       '#F59E0B',
    size:        '~50–200 KB',
  },
] as const;

interface ExportSettings {
  scale:       number;
  quality:     number;
  includeBackground: boolean;
  filename:    string;
}

interface AdvancedExportPanelProps {
  canvasRef?: React.RefObject<HTMLDivElement>;
  onClose:    () => void;
}

export function AdvancedExportPanel({ canvasRef, onClose }: AdvancedExportPanelProps) {
  const { activeDashboard, widgets } = useDashboardStore();
  const { canExport }                = usePlan();
  const { open: openUpgrade }        = useUpgradeModal();
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [done,      setDone]      = useState<Set<ExportFormat>>(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<ExportSettings>({
    scale:             2,
    quality:           0.95,
    includeBackground: true,
    filename:          activeDashboard?.name?.replace(/[^a-z0-9]/gi, '-').toLowerCase() ?? 'dashboard',
  });

  // ─── PNG export via html2canvas ────────────────────────────────────────────
  const exportPNG = useCallback(async () => {
    if (!canvasRef?.current) {
      // Fallback: open public URL as screenshot hint
      toast.error('Canvas ref not available. Use the server-side PNG export for full quality.');
      return;
    }

    try {
      // Dynamically import html2canvas to keep bundle small
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(canvasRef.current, {
        scale:           settings.scale,
        useCORS:         true,
        allowTaint:      true,
        backgroundColor: settings.includeBackground ? '#07070E' : null,
        logging:         false,
        width:           canvasRef.current.scrollWidth,
        height:          canvasRef.current.scrollHeight,
      });

      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const url  = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href     = url;
          link.download = `${settings.filename}.png`;
          link.click();
          URL.revokeObjectURL(url);
          toast.success('PNG exported successfully');
          setDone((p) => new Set(p).add('png'));
        },
        'image/png',
        settings.quality
      );
    } catch (err) {
      console.error('PNG export failed:', err);
      toast.error('PNG export failed. Install html2canvas: npm i html2canvas');
    }
  }, [canvasRef, settings]);

  // ─── PDF export via jsPDF + html2canvas ───────────────────────────────────
  const exportPDF = useCallback(async () => {
    if (!canvasRef?.current) {
      toast.error('Canvas ref required for PDF export');
      return;
    }

    try {
      const [html2canvas, { jsPDF }] = await Promise.all([
        import('html2canvas').then((m) => m.default),
        import('jspdf'),
      ]);

      const canvas = await html2canvas(canvasRef.current, {
        scale:           settings.scale,
        useCORS:         true,
        backgroundColor: settings.includeBackground ? '#07070E' : '#ffffff',
        logging:         false,
      });

      const imgData = canvas.toDataURL('image/png', settings.quality);
      const pdf     = new jsPDF({
        orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
        unit:        'px',
        format:      [canvas.width / settings.scale, canvas.height / settings.scale],
      });

      pdf.addImage(
        imgData, 'PNG', 0, 0,
        canvas.width / settings.scale,
        canvas.height / settings.scale
      );
      pdf.save(`${settings.filename}.pdf`);
      toast.success('PDF exported successfully');
      setDone((p) => new Set(p).add('pdf'));
    } catch (err) {
      console.error('PDF export failed:', err);
      toast.error('PDF export failed. Install: npm i jspdf html2canvas');
    }
  }, [canvasRef, settings]);

  // ─── CSV export ─────────────────────────────────────────────────────────────
  const exportCSV = useCallback(async () => {
    if (!activeDashboard) return;

    // Get unique dataset IDs connected to widgets
    const datasetIds = [
      ...new Set(widgets.filter((w) => w.datasetId).map((w) => w.datasetId!)),
    ];

    if (!datasetIds.length) {
      toast.error('No datasets connected to any widget');
      return;
    }

    try {
      for (const dsId of datasetIds) {
        const [dataset, rowsResp] = await Promise.all([
          datasetsApi.get(dsId),
          datasetsApi.getRows(dsId, { page: 1, pageSize: 50000 }),
        ]);

        const csvData = rowsResp.rows.map((r) => r.data);
        const csv     = Papa.unparse(csvData, { header: true, columns: dataset.columns.map((c) => c.name) });
        const blob    = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url     = URL.createObjectURL(blob);
        const link    = document.createElement('a');
        link.href     = url;
        link.download = `${dataset.name.replace(/\s/g, '_')}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      }
      toast.success(`Exported ${datasetIds.length} CSV file${datasetIds.length > 1 ? 's' : ''}`);
      setDone((p) => new Set(p).add('csv'));
    } catch (err) {
      toast.error('CSV export failed');
    }
  }, [activeDashboard, widgets]);

  // ─── JSON export ─────────────────────────────────────────────────────────────
  const exportJSON = useCallback(async () => {
    if (!activeDashboard) return;

    const exportData = {
      version:   '1.0.0',
      exportedAt: new Date().toISOString(),
      dashboard: {
        id:           activeDashboard.id,
        name:         activeDashboard.name,
        description:  activeDashboard.description,
        theme:        activeDashboard.theme,
        canvasConfig: activeDashboard.canvasConfig,
        widgets:      widgets.map((w) => ({
          id:           w.id,
          type:         w.type,
          title:        w.title,
          position:     w.position,
          config:       w.config,
          style:        w.style,
          fieldMapping: w.fieldMapping,
          datasetId:    w.datasetId,
        })),
      },
    };

    const json = JSON.stringify(exportData, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href     = url;
    link.download = `${settings.filename}-config.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('JSON configuration exported');
    setDone((p) => new Set(p).add('json'));
  }, [activeDashboard, widgets, settings.filename]);

  const EXPORT_FNS: Record<ExportFormat, () => Promise<void>> = {
    png:  exportPNG,
    pdf:  exportPDF,
    csv:  exportCSV,
    json: exportJSON,
  };

  const handleExport = async (format: ExportFormat) => {
    setExporting(format);
    try {
      await EXPORT_FNS[format]();
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 flex-none" style={{ borderBottom: '1px solid var(--nd-border)' }}>
        <div>
          <h2 className="font-display font-bold text-base" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
            Export Dashboard
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--nd-muted)' }}>
            {activeDashboard?.name ?? 'Dashboard'} · {widgets.length} widget{widgets.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setShowSettings(!showSettings)} className="nd-btn-ghost p-1.5">
            <Settings size={14} />
          </button>
          <button onClick={onClose} className="nd-btn-ghost p-1.5"><X size={15} /></button>
        </div>
      </div>

      {/* Settings panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
            style={{ borderBottom: '1px solid var(--nd-border)' }}
          >
            <div className="px-5 py-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--nd-muted)' }}>
                Export Settings
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs" style={{ color: 'var(--nd-muted)' }}>Filename</label>
                  <input
                    className="nd-input text-xs"
                    value={settings.filename}
                    onChange={(e) => setSettings((s) => ({ ...s, filename: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs" style={{ color: 'var(--nd-muted)' }}>
                    Scale ({settings.scale}×)
                  </label>
                  <input
                    type="range" min={1} max={4} step={0.5}
                    value={settings.scale}
                    onChange={(e) => setSettings((s) => ({ ...s, scale: parseFloat(e.target.value) }))}
                    className="w-full"
                    style={{ accentColor: 'var(--nd-primary)' }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="include-bg"
                  checked={settings.includeBackground}
                  onChange={(e) => setSettings((s) => ({ ...s, includeBackground: e.target.checked }))}
                  className="rounded"
                />
                <label htmlFor="include-bg" className="text-xs" style={{ color: 'var(--nd-muted)' }}>
                  Include dark background
                </label>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Export options */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {EXPORT_OPTIONS.map((opt) => {
          const isExporting = exporting === opt.format;
          const isDone      = done.has(opt.format);
          const Icon        = opt.icon;
          const isLocked    = !canExport(opt.format);

          // Locked card — shown for formats the current plan doesn't allow
          if (isLocked) {
            return (
              <button
                key={opt.format}
                onClick={() => openUpgrade(`${opt.label} export requires a Pro plan.`)}
                className="w-full flex items-center gap-4 p-4 rounded-xl text-left transition-all
                           hover:brightness-110"
                style={{
                  background: 'var(--nd-panel-2)',
                  border:     '1px solid var(--nd-border)',
                  opacity:    0.6,
                }}
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-none"
                  style={{ background: opt.color + '18' }}
                >
                  <Icon size={20} style={{ color: opt.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>{opt.label}</p>
                    <span
                      className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                      style={{ background: 'var(--nd-primary-dim)', color: 'var(--nd-primary)' }}
                    >
                      PRO
                    </span>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--nd-muted)' }}>{opt.description}</p>
                </div>
                <div
                  className="flex-none w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ background: 'var(--nd-border)' }}
                >
                  <Lock size={13} style={{ color: 'var(--nd-muted)' }} />
                </div>
              </button>
            );
          }

          return (
            <motion.button
              key={opt.format}
              onClick={() => !isExporting && handleExport(opt.format)}
              disabled={!!exporting}
              className="w-full flex items-center gap-4 p-4 rounded-xl text-left transition-all"
              style={{
                background:  isDone ? `${opt.color}10` : 'var(--nd-panel-2)',
                border:      `1px solid ${isDone ? opt.color + '40' : 'var(--nd-border)'}`,
                cursor:      exporting ? 'wait' : 'pointer',
              }}
              whileHover={{ scale: exporting ? 1 : 1.01 }}
              whileTap={{ scale: 0.98 }}
            >
              {/* Icon */}
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center flex-none"
                style={{ background: opt.color + '18' }}
              >
                <Icon size={20} style={{ color: opt.color }} />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>{opt.label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--nd-muted)' }}>{opt.description}</p>
                <p className="text-xs mt-1" style={{ color: opt.color, opacity: 0.7 }}>
                  Estimated size: {opt.size}
                </p>
              </div>

              {/* State indicator */}
              <div className="flex-none w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: isDone ? opt.color + '20' : 'var(--nd-border)' }}>
                {isExporting
                  ? <Loader2 size={15} className="animate-spin" style={{ color: opt.color }} />
                  : isDone
                    ? <Check size={15} style={{ color: opt.color }} />
                    : <Download size={14} style={{ color: 'var(--nd-muted)' }} />}
              </div>
            </motion.button>
          );
        })}

        {/* Export all */}
        {done.size === 0 && !exporting && (
          <button
            onClick={async () => {
              for (const opt of EXPORT_OPTIONS) {
                await handleExport(opt.format);
                await new Promise((r) => setTimeout(r, 500));
              }
            }}
            className="w-full py-3 rounded-xl text-sm font-semibold transition-all"
            style={{
              background: 'var(--nd-primary-dim)',
              border:     '1px solid var(--nd-primary)',
              color:      'var(--nd-primary)',
            }}
          >
            Export all formats
          </button>
        )}
      </div>

      {/* Footer note */}
      <div className="px-5 py-3 flex-none" style={{ borderTop: '1px solid var(--nd-border)' }}>
        <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
          PNG/PDF require <code className="text-xs font-mono" style={{ color: 'var(--nd-primary)' }}>html2canvas</code> and{' '}
          <code className="text-xs font-mono" style={{ color: 'var(--nd-primary)' }}>jspdf</code> packages.
          CSV and JSON work without additional dependencies.
        </p>
      </div>
    </div>
  );
}
