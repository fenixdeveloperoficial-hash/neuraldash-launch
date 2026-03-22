'use client';

import { useRef } from 'react';
import { Plus, ZoomIn, ZoomOut, Grid3x3, RotateCcw, Save, Loader2 } from 'lucide-react';
import { useDashboardStore } from '@/stores';
import { AnimatePresence, motion } from 'framer-motion';

interface CanvasToolbarProps {
  onAddWidget: () => void;
  canvasRef?:  React.RefObject<HTMLDivElement>;
}

export function CanvasToolbar({ onAddWidget, canvasRef }: CanvasToolbarProps) {
  const { canvasConfig, setCanvasConfig, isDirty, isSaving } = useDashboardStore();

  const zoom    = canvasConfig.zoom ?? 1;
  const setZoom = (z: number) => setCanvasConfig({ zoom: Math.min(2, Math.max(0.25, z)) });

  return (
    <div
      className="flex items-center gap-2 px-4 py-2"
      style={{ borderBottom: '1px solid var(--nd-border)', background: 'var(--nd-panel)' }}
    >
      {/* Add widget */}
      <button onClick={onAddWidget} className="nd-btn-primary text-xs py-1.5 px-3">
        <Plus size={13} /> Add Widget
      </button>

      <div className="w-px h-5 mx-1" style={{ background: 'var(--nd-border)' }} />

      {/* Zoom controls */}
      <button onClick={() => setZoom(zoom - 0.1)} className="nd-btn-ghost p-1.5">
        <ZoomOut size={14} />
      </button>
      <span
        className="text-xs font-mono w-12 text-center"
        style={{ color: 'var(--nd-muted)' }}
      >
        {Math.round(zoom * 100)}%
      </span>
      <button onClick={() => setZoom(zoom + 0.1)} className="nd-btn-ghost p-1.5">
        <ZoomIn size={14} />
      </button>
      <button onClick={() => setZoom(1)} className="nd-btn-ghost p-1.5" title="Reset zoom">
        <RotateCcw size={13} />
      </button>

      <div className="w-px h-5 mx-1" style={{ background: 'var(--nd-border)' }} />

      {/* Snap grid toggle */}
      <button
        onClick={() => setCanvasConfig({ snapGrid: !canvasConfig.snapGrid })}
        className="nd-btn-ghost flex items-center gap-1.5 text-xs"
        style={{
          color:      canvasConfig.snapGrid ? 'var(--nd-primary)' : 'var(--nd-muted)',
          background: canvasConfig.snapGrid ? 'var(--nd-primary-dim)' : 'transparent',
        }}
      >
        <Grid3x3 size={13} />
        Snap
      </button>

      {/* Background selector */}
      <div className="flex items-center gap-1 ml-1">
        {(['none', 'dots', 'grid'] as const).map((bg) => (
          <button
            key={bg}
            onClick={() => setCanvasConfig({ background: bg })}
            className="nd-btn-ghost text-xs capitalize px-2 py-1"
            style={{
              background: canvasConfig.background === bg ? 'var(--nd-primary-dim)' : 'transparent',
              color:      canvasConfig.background === bg ? 'var(--nd-primary)' : 'var(--nd-muted)',
            }}
          >
            {bg}
          </button>
        ))}
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Save indicator */}
      <AnimatePresence>
        {(isDirty || isSaving) && (
          <motion.div
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            className="flex items-center gap-1.5 text-xs"
            style={{ color: isSaving ? 'var(--nd-primary)' : 'var(--nd-warning)' }}
          >
            {isSaving
              ? <><Loader2 size={12} className="animate-spin" /> Saving…</>
              : <><Save size={12} /> Unsaved</>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

