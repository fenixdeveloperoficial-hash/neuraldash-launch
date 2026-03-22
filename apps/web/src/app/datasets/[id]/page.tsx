'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery }              from '@tanstack/react-query';
import { motion }                from 'framer-motion';
import { ArrowLeft }             from 'lucide-react';

import { AppShell }          from '@/components/layout/AppShell';
import { SpreadsheetEditor } from '@/components/spreadsheet/SpreadsheetEditor';
import { datasetsApi }       from '@/lib/api';

export default function DatasetDetailPage() {
  const { id }    = useParams<{ id: string }>();
  const router    = useRouter();

  const { data: dataset, isLoading, isError } = useQuery({
    queryKey: ['dataset', id],
    queryFn:  () => datasetsApi.get(id),
    enabled:  !!id,
  });

  return (
    <AppShell>
      <div className="flex flex-col h-full">
        {/* Sub-topbar */}
        <div
          className="flex items-center gap-3 px-4 py-2 flex-none"
          style={{ borderBottom: '1px solid var(--nd-border)', background: 'var(--nd-panel)' }}
        >
          <button
            onClick={() => router.push('/datasets')}
            className="nd-btn-ghost flex items-center gap-1.5 text-xs"
          >
            <ArrowLeft size={13} /> Datasets
          </button>
          <span style={{ color: 'var(--nd-border)' }}>/</span>
          {isLoading ? (
            <div className="nd-skeleton h-4 w-32 rounded" />
          ) : (
            <span className="text-sm font-semibold" style={{ color: 'var(--nd-text)' }}>
              {dataset?.name ?? 'Dataset'}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0">
          {isError ? (
            <div className="flex h-full items-center justify-center flex-col gap-4">
              <p className="text-2xl">⚠️</p>
              <p className="font-semibold" style={{ color: 'var(--nd-text)' }}>Dataset not found</p>
              <button onClick={() => router.push('/datasets')} className="nd-btn-primary text-sm">
                Back to datasets
              </button>
            </div>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="nd-skeleton h-9 rounded" />
              ))}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full"
            >
              <SpreadsheetEditor datasetId={id} />
            </motion.div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
