'use client';

import { useCallback, useRef, useState, useEffect } from 'react';
import ReactGridLayout, { type Layout } from 'react-grid-layout';
import { motion, AnimatePresence } from 'framer-motion';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

import { useDashboardStore, useUIStore } from '@/stores';
import { WidgetRenderer } from '@/components/widgets/WidgetRenderer';
import { CanvasToolbar }  from './CanvasToolbar';
import { WidgetPicker }   from './WidgetPicker';
import { cn }             from '@/lib/utils';
import { widgetsApi }     from '@/lib/api';
import type { Widget }    from '@neuraldash/types';

const COLS       = 24;
const ROW_HEIGHT = 40;

// Simple debounce helper (no extra dep needed)
function debounce<T extends (...args: Parameters<T>) => void>(fn: T, ms: number) {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function DashboardCanvas({ canvasRef: externalRef }: { canvasRef?: React.RefObject<HTMLDivElement> }) {
  const { widgets, updateWidget, canvasConfig, setCanvasConfig, markSaved, markDirty } = useDashboardStore();
  const { selectWidget, selectedWidgetId }                       = useUIStore();
  const [widgetPickerOpen, setWidgetPickerOpen] = useState(false);
  // Use the externally-provided ref when available (so the editor page can pass it to RightPanel/export)
  const internalRef                             = useRef<HTMLDivElement>(null);
  const canvasRef                               = externalRef ?? internalRef;

  // Compute grid width from container
  const [containerWidth, setContainerWidth] = useState(1200);
  const measuredRef = useCallback((node: HTMLDivElement | null) => {
    if (node) setContainerWidth(node.offsetWidth);
  }, []);

  // ─── Debounced bulk-save to backend ────────────────────────────────────────
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bulkSave = useCallback(
    debounce((widgetsToSave: Widget[]) => {
      widgetsApi
        .bulkUpdate(
          widgetsToSave.map((w) => ({
            id:       w.id,
            position: w.position,
          }))
        )
        .then(() => markSaved())
        .catch(console.error);
    }, 800),
    [markSaved]
  );

  // Build layout from widgets
  const layout: Layout[] = widgets.map((w) => ({
    i:    w.id,
    x:    w.position.x,
    y:    w.position.y,
    w:    w.position.w,
    h:    w.position.h,
    minW: w.position.minW ?? 2,
    minH: w.position.minH ?? 2,
  }));

  const onLayoutChange = useCallback(
    (newLayout: Layout[]) => {
      // Update store optimistically
      const updatedWidgets = widgets.map((w) => {
        const item = newLayout.find((l) => l.i === w.id);
        if (!item) return w;
        return {
          ...w,
          position: { ...w.position, x: item.x, y: item.y, w: item.w, h: item.h },
        };
      });

      updatedWidgets.forEach((w) => updateWidget(w.id, { position: w.position }));
      markDirty();
      bulkSave(updatedWidgets);
    },
    [widgets, updateWidget, markDirty, bulkSave]
  );

  const backgroundClass =
    canvasConfig.background === 'dots'  ? 'nd-canvas-dots'  :
    canvasConfig.background === 'grid'  ? 'nd-canvas-grid'  : '';

  const zoom = Math.min(2, Math.max(0.25, canvasConfig.zoom ?? 1));

  return (
    <div className="relative flex flex-col h-full overflow-hidden">
      {/* Canvas toolbar — canvasRef forwarded for PNG/PDF export */}
      <CanvasToolbar onAddWidget={() => setWidgetPickerOpen(true)} canvasRef={canvasRef} />

      {/* Canvas scroll container */}
      <div
        ref={measuredRef}
        className={cn('flex-1 overflow-auto', backgroundClass)}
        style={{ background: 'var(--nd-bg)', cursor: 'default' }}
        onClick={(e) => { if (e.target === e.currentTarget) selectWidget(null); }}
      >
        {/* Zoom wrapper — CSS transform scales the entire grid */}
        <div
          ref={canvasRef}
          style={{
            transform:       `scale(${zoom})`,
            transformOrigin: 'top left',
            width:           `${(1 / zoom) * 100}%`,
            minHeight:       `${(1 / zoom) * 100}%`,
          }}
        >
          <ReactGridLayout
            width={containerWidth}
            layout={layout}
            cols={COLS}
            rowHeight={ROW_HEIGHT}
            margin={[12, 12]}
            containerPadding={[24, 24]}
            compactType={null}
            preventCollision={false}
            isDroppable
            draggableHandle=".nd-widget-drag-handle"
            onLayoutChange={onLayoutChange}
          >
            {widgets.map((widget) => (
              <div
                key={widget.id}
                onClick={(e) => { e.stopPropagation(); selectWidget(widget.id); }}
                className={cn(
                  'nd-card overflow-hidden transition-shadow duration-200',
                  selectedWidgetId === widget.id && 'nd-widget-selected'
                )}
                style={{
                  background:   widget.style?.backgroundColor ?? 'var(--nd-panel)',
                  borderColor:  widget.style?.borderColor     ?? 'var(--nd-border)',
                  borderRadius: widget.style?.borderRadius != null ? `${widget.style.borderRadius}px` : 'var(--nd-radius)',
                  opacity:      widget.style?.opacity ?? 1,
                }}
              >
                <WidgetRenderer widget={widget} />
              </div>
            ))}
          </ReactGridLayout>

          {/* Empty state */}
          {widgets.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 pointer-events-none"
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{ background: 'var(--nd-primary-dim)', border: '1px dashed var(--nd-primary)' }}
              >
                <span className="text-3xl">⬡</span>
              </div>
              <div className="text-center">
                <p className="font-display font-semibold text-lg" style={{ color: 'var(--nd-text)' }}>
                  Your canvas is empty
                </p>
                <p className="text-sm mt-1" style={{ color: 'var(--nd-muted)' }}>
                  Click <strong>+ Add Widget</strong> in the toolbar to get started
                </p>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Widget picker modal */}
      <AnimatePresence>
        {widgetPickerOpen && (
          <WidgetPicker onClose={() => setWidgetPickerOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
