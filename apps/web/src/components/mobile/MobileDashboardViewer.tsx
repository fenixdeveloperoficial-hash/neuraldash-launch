'use client';

import {
  useState, useRef, useCallback, useEffect,
  type TouchEvent, type WheelEvent,
} from 'react';
import { motion, PanInfo, useMotionValue, useTransform, animate } from 'framer-motion';
import { ZoomIn, ZoomOut, RotateCcw, List, X } from 'lucide-react';
import type { Dashboard, Widget } from '@neuraldash/types';
import { WidgetRenderer } from '@/components/widgets/WidgetRenderer';

// ─── Mobile gesture state ─────────────────────────────────────────────────────
interface GestureState {
  scale:   number;
  originX: number;
  originY: number;
  translateX: number;
  translateY: number;
}

const MIN_SCALE = 0.4;
const MAX_SCALE = 2.5;
const CANVAS_W  = 1200;
const CANVAS_H  = 1600;
const COL_W     = CANVAS_W / 24;
const ROW_H     = 40;

interface MobileDashboardViewerProps {
  dashboard: Dashboard;
  readOnly?: boolean;
}

export function MobileDashboardViewer({ dashboard, readOnly = true }: MobileDashboardViewerProps) {
  const widgets     = dashboard.widgets ?? [];
  const [listOpen,  setListOpen]  = useState(false);
  const [activeWidget, setActiveWidget] = useState<Widget | null>(null);

  // Gesture state
  const [gesture, setGesture] = useState<GestureState>({
    scale:      1,
    originX:    0,
    originY:    0,
    translateX: 0,
    translateY: 0,
  });

  const lastTouchRef    = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null);
  const containerRef    = useRef<HTMLDivElement>(null);

  // Touch gesture handlers
  const getTouchDist = (t: TouchList) =>
    Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  const getTouchMid = (t: TouchList) => ({
    x: (t[0].clientX + t[1].clientX) / 2,
    y: (t[0].clientY + t[1].clientY) / 2,
  });

  const onTouchStart = useCallback((e: TouchEvent) => {
    if (e.touches.length === 2) {
      lastTouchRef.current = {
        dist: getTouchDist(e.touches),
        mid:  getTouchMid(e.touches),
      };
    }
  }, []);

  const onTouchMove = useCallback((e: TouchEvent) => {
    if (e.touches.length !== 2 || !lastTouchRef.current) return;

    const newDist = getTouchDist(e.touches);
    const newMid  = getTouchMid(e.touches);
    const ratio   = newDist / lastTouchRef.current.dist;

    setGesture((prev) => {
      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev.scale * ratio));
      const dx = newMid.x - lastTouchRef.current!.mid.x;
      const dy = newMid.y - lastTouchRef.current!.mid.y;

      return {
        ...prev,
        scale:      nextScale,
        translateX: prev.translateX + dx,
        translateY: prev.translateY + dy,
      };
    });

    lastTouchRef.current = { dist: newDist, mid: newMid };
  }, []);

  const onTouchEnd = useCallback(() => {
    lastTouchRef.current = null;
  }, []);

  const resetZoom = () => setGesture({ scale: 1, originX: 0, originY: 0, translateX: 0, translateY: 0 });
  const zoomIn    = () => setGesture((p) => ({ ...p, scale: Math.min(MAX_SCALE, p.scale * 1.25) }));
  const zoomOut   = () => setGesture((p) => ({ ...p, scale: Math.max(MIN_SCALE, p.scale * 0.8) }));

  // Compute canvas size from widgets
  const canvasWidth  = CANVAS_W;
  const canvasHeight = widgets.reduce((h, w) =>
    Math.max(h, (w.position.y + w.position.h) * ROW_H + 48), 400);

  return (
    <div className="relative flex flex-col h-full overflow-hidden" style={{ background: 'var(--nd-bg)' }}>

      {/* Mobile toolbar */}
      <div
        className="flex-none flex items-center justify-between px-4 py-2"
        style={{ background: 'var(--nd-panel)', borderBottom: '1px solid var(--nd-border)' }}
      >
        <span className="text-sm font-semibold truncate" style={{ color: 'var(--nd-text)', maxWidth: 200 }}>
          {dashboard.name}
        </span>
        <div className="flex items-center gap-1">
          <button onClick={zoomOut} className="nd-btn-ghost p-2"><ZoomOut size={15} /></button>
          <span className="text-xs font-mono w-10 text-center" style={{ color: 'var(--nd-muted)' }}>
            {Math.round(gesture.scale * 100)}%
          </span>
          <button onClick={zoomIn} className="nd-btn-ghost p-2"><ZoomIn size={15} /></button>
          <button onClick={resetZoom} className="nd-btn-ghost p-2"><RotateCcw size={13} /></button>
          <button
            onClick={() => setListOpen(!listOpen)}
            className="nd-btn-ghost p-2"
          >
            <List size={15} />
          </button>
        </div>
      </div>

      {/* Canvas area */}
      <div
        ref={containerRef}
        className="flex-1 overflow-hidden"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ touchAction: 'none' }}
      >
        <div
          style={{
            transform:    `translate(${gesture.translateX}px, ${gesture.translateY}px) scale(${gesture.scale})`,
            transformOrigin: 'top left',
            width:        canvasWidth,
            height:       canvasHeight,
            position:     'relative',
            willChange:   'transform',
          }}
        >
          {/* Background grid */}
          <div
            className="absolute inset-0 nd-canvas-dots"
            style={{ opacity: 0.4 }}
          />

          {/* Widgets */}
          {widgets.map((widget) => {
            const x = widget.position.x * COL_W;
            const y = widget.position.y * ROW_H;
            const w = widget.position.w * COL_W;
            const h = widget.position.h * ROW_H;

            return (
              <motion.div
                key={widget.id}
                className="absolute nd-card overflow-hidden"
                style={{
                  left:   x + 6,
                  top:    y + 6,
                  width:  w - 12,
                  height: h - 12,
                  background:   (widget.style as Record<string, string>)?.backgroundColor ?? 'var(--nd-panel)',
                  borderColor:  (widget.style as Record<string, string>)?.borderColor     ?? 'var(--nd-border)',
                }}
                whileTap={{ scale: 0.98 }}
                onTap={() => setActiveWidget(activeWidget?.id === widget.id ? null : widget)}
              >
                <WidgetRenderer widget={widget} isPreview={false} />
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Widget list drawer */}
      {listOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="absolute inset-y-0 right-0 w-72 z-30 overflow-y-auto"
          style={{ background: 'var(--nd-panel)', borderLeft: '1px solid var(--nd-border)' }}
        >
          <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid var(--nd-border)' }}>
            <span className="font-semibold text-sm" style={{ color: 'var(--nd-text)' }}>Widgets</span>
            <button onClick={() => setListOpen(false)} className="nd-btn-ghost p-1.5"><X size={14} /></button>
          </div>
          <div className="p-3 space-y-2">
            {widgets.map((w) => (
              <button
                key={w.id}
                onClick={() => {
                  setActiveWidget(w);
                  setListOpen(false);
                  // Scroll to widget
                  const x = w.position.x * COL_W * gesture.scale;
                  const y = w.position.y * ROW_H * gesture.scale;
                  setGesture((p) => ({ ...p, translateX: -x + 20, translateY: -y + 80 }));
                }}
                className="w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all"
                style={{ background: 'var(--nd-panel-2)', border: '1px solid var(--nd-border)' }}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-none text-sm"
                  style={{ background: 'var(--nd-primary-dim)' }}
                >
                  {w.type === 'metric_card' ? '📊' : w.type.includes('chart') ? '📈' : '📋'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: 'var(--nd-text)' }}>{w.title}</p>
                  <p className="text-xs capitalize" style={{ color: 'var(--nd-muted)' }}>{w.type.replace('_', ' ')}</p>
                </div>
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Active widget detail sheet (slides up from bottom) */}
      {activeWidget && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="absolute inset-x-0 bottom-0 z-30 rounded-t-2xl overflow-hidden"
          style={{
            background: 'var(--nd-panel)',
            border:     '1px solid var(--nd-border)',
            maxHeight:  '60vh',
          }}
        >
          {/* Drag handle */}
          <div className="flex flex-col items-center pt-3 pb-1">
            <div className="w-10 h-1.5 rounded-full" style={{ background: 'var(--nd-border)' }} />
          </div>

          <div className="flex items-center justify-between px-4 py-2">
            <h3 className="font-semibold text-sm" style={{ color: 'var(--nd-text)' }}>
              {activeWidget.title}
            </h3>
            <button onClick={() => setActiveWidget(null)} className="nd-btn-ghost p-1.5"><X size={14} /></button>
          </div>

          <div style={{ height: 280, padding: '0 16px 16px' }}>
            <div className="nd-card h-full overflow-hidden">
              <WidgetRenderer widget={activeWidget} />
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
