'use client';

import { useState, useRef }  from 'react';
import { useRouter }         from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Database, Trash2, Edit2, Clock,
  Rows3, Upload, X, Loader2, FileText,
} from 'lucide-react';
import { format }            from 'date-fns';
import toast                 from 'react-hot-toast';
import Papa                  from 'papaparse';

import { AppShell }      from '@/components/layout/AppShell';
import { datasetsApi }   from '@/lib/api';
import { useRequireAuth } from '@/hooks/useAuth';
import { usePlan }        from '@/hooks/usePlan';
import { LimitBanner, useUpgradeModal } from '@/components/plan/PlanUI';
import type { Dataset }  from '@neuraldash/types';

// ─── CSV-first create modal ───────────────────────────────────────────────────
function CreateDatasetModal({ onClose }: { onClose: () => void }) {
  const router  = useRouter();
  const qc      = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name,    setName]    = useState('');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [tab,     setTab]     = useState<'blank' | 'csv'>('blank');

  // ── Blank dataset ──
  const createBlankMutation = useMutation({
    mutationFn: () => datasetsApi.create(name.trim() || 'Untitled Dataset', []),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['datasets'] });
      toast.success('Dataset created');
      onClose();
      router.push(`/datasets/${d.id}`);
    },
    onError: () => toast.error('Failed to create dataset'),
  });

  // ── CSV → create blank → import ──
  const csvMutation = useMutation({
    mutationFn: async () => {
      if (!csvFile) throw new Error('No file');
      const datasetName = name.trim() || csvFile.name.replace(/\.csv$/i, '');
      const ds = await datasetsApi.create(datasetName, []);
      await datasetsApi.importCSV(ds.id, csvFile);
      return ds;
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['datasets'] });
      toast.success('Dataset imported from CSV');
      onClose();
      router.push(`/datasets/${d.id}`);
    },
    onError: () => toast.error('CSV import failed'),
  });

  const handleFile = (file: File) => {
    setCsvFile(file);
    if (!name) setName(file.name.replace(/\.csv$/i, ''));
    // Preview first 5 rows
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const { data, meta } = Papa.parse<string[]>(text, { header: false, preview: 6 });
      const headers = (data[0] ?? []) as string[];
      const rows    = data.slice(1, 6) as string[][];
      setPreview({ headers, rows });
    };
    reader.readAsText(file);
  };

  const isPending = createBlankMutation.isPending || csvMutation.isPending;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'var(--nd-overlay)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget && !isPending) onClose(); }}
    >
      <motion.div
        className="nd-card w-full max-w-lg mx-4 overflow-hidden"
        initial={{ scale: 0.95, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: '1px solid var(--nd-border)' }}
        >
          <h2
            className="font-display font-bold text-base"
            style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
          >
            New Dataset
          </h2>
          <button onClick={onClose} disabled={isPending} className="nd-btn-ghost p-1.5">
            <X size={15} />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex items-center px-5 gap-4 pt-4"
          style={{ borderBottom: '1px solid var(--nd-border)' }}
        >
          {(['blank', 'csv'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="pb-3 text-sm font-medium transition-colors relative"
              style={{ color: tab === t ? 'var(--nd-primary)' : 'var(--nd-muted)' }}
            >
              {t === 'blank' ? 'Blank dataset' : 'Import CSV'}
              {tab === t && (
                <span
                  className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full"
                  style={{ background: 'var(--nd-primary)' }}
                />
              )}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {/* Dataset name */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
              Name
            </label>
            <input
              autoFocus
              className="nd-input"
              placeholder={tab === 'csv' ? 'Auto-detected from filename' : 'e.g. Monthly Revenue 2024'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && tab === 'blank') createBlankMutation.mutate();
              }}
            />
          </div>

          {/* CSV tab content */}
          {tab === 'csv' && (
            <>
              {/* Drop zone */}
              <div
                className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer
                           transition-all hover:border-[var(--nd-primary)] hover:bg-[var(--nd-primary-dim)]"
                style={{ borderColor: csvFile ? 'var(--nd-primary)' : 'var(--nd-border)' }}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files[0];
                  if (file?.name.endsWith('.csv')) handleFile(file);
                  else toast.error('Please drop a .csv file');
                }}
              >
                {csvFile ? (
                  <div className="flex items-center justify-center gap-3">
                    <FileText size={20} style={{ color: 'var(--nd-primary)' }} />
                    <div className="text-left">
                      <p className="text-sm font-medium" style={{ color: 'var(--nd-text)' }}>
                        {csvFile.name}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
                        {(csvFile.size / 1024).toFixed(1)} KB
                        {preview && ` · ${preview.headers.length} columns detected`}
                      </p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setCsvFile(null); setPreview(null); }}
                      className="ml-auto p-1 rounded hover:bg-[var(--nd-border)]"
                    >
                      <X size={13} style={{ color: 'var(--nd-muted)' }} />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload size={24} className="mx-auto mb-2" style={{ color: 'var(--nd-muted)' }} />
                    <p className="text-sm font-medium" style={{ color: 'var(--nd-text)' }}>
                      Drop a CSV file or click to browse
                    </p>
                    <p className="text-xs mt-1" style={{ color: 'var(--nd-muted)' }}>
                      Supports .csv files up to 50 MB
                    </p>
                  </>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
                />
              </div>

              {/* Preview table */}
              {preview && preview.headers.length > 0 && (
                <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--nd-border)' }}>
                  <p
                    className="px-3 py-2 text-xs font-semibold"
                    style={{ background: 'var(--nd-panel-2)', color: 'var(--nd-muted)' }}
                  >
                    Preview (first 5 rows)
                  </p>
                  <div className="overflow-x-auto">
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: 'var(--nd-panel-2)' }}>
                          {preview.headers.map((h) => (
                            <th
                              key={h}
                              className="px-3 py-1.5 text-xs font-semibold text-left truncate max-w-[120px]"
                              style={{
                                color:        'var(--nd-muted)',
                                borderBottom: '1px solid var(--nd-border)',
                                borderRight:  '1px solid var(--nd-border)',
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {preview.rows.map((row, ri) => (
                          <tr key={ri}>
                            {row.map((cell, ci) => (
                              <td
                                key={ci}
                                className="px-3 py-1.5 text-xs truncate max-w-[120px]"
                                style={{
                                  color:        'var(--nd-text)',
                                  borderBottom: '1px solid var(--nd-border)',
                                  borderRight:  '1px solid var(--nd-border)',
                                }}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex gap-3 px-5 py-4"
          style={{ borderTop: '1px solid var(--nd-border)' }}
        >
          <button
            onClick={onClose}
            disabled={isPending}
            className="nd-btn-ghost flex-1 justify-center py-2 text-sm"
          >
            Cancel
          </button>
          <button
            onClick={() => tab === 'blank' ? createBlankMutation.mutate() : csvMutation.mutate()}
            disabled={isPending || (tab === 'csv' && !csvFile)}
            className="nd-btn-primary flex-1 justify-center py-2 text-sm"
          >
            {isPending ? (
              <><Loader2 size={13} className="animate-spin" /> {tab === 'csv' ? 'Importing…' : 'Creating…'}</>
            ) : (
              tab === 'csv' ? 'Import & Create' : 'Create Dataset'
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Dataset row card ─────────────────────────────────────────────────────────
function DatasetRow({
  dataset, delay, onOpen, onDelete,
}: {
  dataset:  Dataset;
  delay:    number;
  onOpen:   () => void;
  onDelete: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      className="nd-card flex items-center gap-4 px-5 py-4 cursor-pointer group
                 hover:border-[var(--nd-primary)] transition-all duration-150"
      onClick={onOpen}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-none"
        style={{ background: 'var(--nd-primary-dim)' }}
      >
        <Database size={18} style={{ color: 'var(--nd-primary)' }} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate" style={{ color: 'var(--nd-text)' }}>
          {dataset.name}
        </p>
        <div className="flex items-center gap-3 mt-0.5">
          <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--nd-muted)' }}>
            <Rows3 size={11} /> {dataset.rowCount.toLocaleString()} rows
          </span>
          <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--nd-muted)' }}>
            <Database size={11} /> {dataset.columns.length} columns
          </span>
          <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--nd-muted)' }}>
            <Clock size={11} /> {format(new Date(dataset.updatedAt), 'MMM d, yyyy')}
          </span>
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-1">
        {dataset.columns.slice(0, 4).map((col) => (
          <span key={col.id} className="nd-badge nd-badge-primary text-xs">
            {col.name}
          </span>
        ))}
        {dataset.columns.length > 4 && (
          <span className="text-xs" style={{ color: 'var(--nd-muted)' }}>
            +{dataset.columns.length - 4}
          </span>
        )}
      </div>

      <div
        className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onOpen}
          className="nd-btn-ghost p-2"
          title="Open dataset"
        >
          <Edit2 size={14} />
        </button>
        <button
          onClick={onDelete}
          className="nd-btn-ghost p-2"
          title="Delete dataset"
          style={{ color: 'var(--nd-danger)' }}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </motion.div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function DatasetsPage() {
  const router = useRouter();
  const qc     = useQueryClient();
  useRequireAuth();
  const { datasetsAtLimit }   = usePlan();
  const { open: openUpgrade } = useUpgradeModal();
  const [modalOpen, setModalOpen] = useState(false);

  const { data: datasets = [], isLoading } = useQuery({
    queryKey: ['datasets'],
    queryFn:  datasetsApi.list,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => datasetsApi.delete(id),
    onSuccess:  () => {
      qc.invalidateQueries({ queryKey: ['datasets'] });
      toast.success('Dataset deleted');
    },
    onError: () => toast.error('Failed to delete dataset'),
  });

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 nd-page-content">

          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8"
          >
            <div>
              <h1
                className="font-display font-bold text-2xl"
                style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
              >
                Datasets
              </h1>
              <p className="text-sm mt-1" style={{ color: 'var(--nd-muted)' }}>
                {datasets.length} dataset{datasets.length !== 1 ? 's' : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => datasetsAtLimit ? openUpgrade("You've reached the free-plan limit of 3 datasets.") : setModalOpen(true)}
                className="nd-btn-ghost flex items-center gap-2 text-sm"
              >
                <Upload size={14} /> Import CSV
              </button>
              <button
                onClick={() => datasetsAtLimit ? openUpgrade("You've reached the free-plan limit of 3 datasets.") : setModalOpen(true)}
                className="nd-btn-primary"
              >
                <Plus size={15} /> New Dataset
              </button>
            </div>
          </motion.div>

          <LimitBanner resource="datasets" />

          {/* List */}
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="nd-skeleton h-20 rounded-xl" />
              ))}
            </div>
          ) : datasets.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-24"
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                style={{ background: 'var(--nd-primary-dim)', border: '1px dashed var(--nd-primary)' }}
              >
                <Database size={28} style={{ color: 'var(--nd-primary)' }} />
              </div>
              <h2
                className="font-display font-bold text-lg mb-2"
                style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
              >
                No datasets yet
              </h2>
              <p className="text-sm mb-6" style={{ color: 'var(--nd-muted)' }}>
                Create a blank dataset or import data from a CSV file
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => setModalOpen(true)}
                  className="nd-btn-ghost"
                >
                  <Upload size={15} /> Import CSV
                </button>
                <button
                  onClick={() => setModalOpen(true)}
                  className="nd-btn-primary"
                >
                  <Plus size={15} /> New Dataset
                </button>
              </div>
            </motion.div>
          ) : (
            <div className="space-y-3">
              {datasets.map((dataset, i) => (
                <DatasetRow
                  key={dataset.id}
                  dataset={dataset}
                  delay={i * 0.04}
                  onOpen={() => router.push(`/datasets/${dataset.id}`)}
                  onDelete={() => deleteMutation.mutate(dataset.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create / import modal */}
      <AnimatePresence>
        {modalOpen && <CreateDatasetModal onClose={() => setModalOpen(false)} />}
      </AnimatePresence>
    </AppShell>
  );
}
