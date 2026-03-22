'use client';

import { memo, useRef, useState, useEffect, Suspense, lazy } from 'react';
import { motion }          from 'framer-motion';
import type { Widget }     from '@neuraldash/types';
import { ChartSkeleton }   from '@/components/widgets/ChartSkeleton';

// ─── Intersection-based lazy loader ──────────────────────────────────────────
interface LazyWidgetProps {
  widget:        Widget;
  rootMargin?:   string;
  threshold?:    number;
  children:      React.ReactNode;
}

export function LazyWidget({
  widget, rootMargin = '200px', threshold = 0, children,
}: LazyWidgetProps) {
  const ref       = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin, threshold]);

  return (
    <div ref={ref} className="h-full w-full">
      {visible ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="h-full w-full"
        >
          {children}
        </motion.div>
      ) : (
        <ChartSkeleton />
      )}
    </div>
  );
}

// ─── Memoized widget wrapper ──────────────────────────────────────────────────
interface MemoWidgetProps {
  widget:      Widget;
  isSelected:  boolean;
  onClick:     () => void;
  children:    React.ReactNode;
}

function computeStyleString(widget: Widget): string {
  // Create a stable string from relevant style props for memoization
  const s = widget.style ?? {};
  return JSON.stringify([
    s.backgroundColor, s.borderColor, s.borderRadius,
    s.opacity, s.shadow, (s as Record<string, unknown>).animation,
  ]);
}

function applyWidgetAnimation(animation: string | undefined): string {
  switch (animation) {
    case 'pulse':   return 'animate-pulse-ring';
    case 'float':   return 'animate-float';
    case 'shimmer': return 'animate-shimmer';
    default:        return '';
  }
}

export const MemoizedWidget = memo(
  function MemoizedWidget({ widget, isSelected, onClick, children }: MemoWidgetProps) {
    const s = widget.style as Record<string, unknown> ?? {};
    const animation  = s.animation as string | undefined;
    const gradient   = s.gradient as boolean | undefined;
    const glowColor  = s.glowColor as string | undefined;
    const glowIntensity = s.glowIntensity as number ?? 30;
    const backdropBlur  = s.backdropBlur as boolean | undefined;

    const bgStyle = gradient
      ? {
          background: `linear-gradient(${
            { 'to-r': '90deg', 'to-br': '135deg', 'to-b': '180deg', 'to-bl': '225deg' }[
              (s.gradientDir as string) ?? 'to-br'
            ] ?? '135deg'
          }, ${s.gradientFrom ?? 'var(--nd-primary)'}, ${s.gradientTo ?? 'var(--nd-panel)'})`,
        }
      : { background: (s.backgroundColor as string) ?? 'var(--nd-panel)' };

    const glowStyle = glowColor
      ? { boxShadow: `0 0 ${glowIntensity * 0.6}px color-mix(in srgb, ${glowColor} ${glowIntensity}%, transparent)` }
      : {};

    const blurStyle = backdropBlur
      ? { backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }
      : {};

    return (
      <div
        className={`h-full w-full overflow-hidden transition-all duration-200 ${applyWidgetAnimation(animation)}`}
        style={{
          ...bgStyle,
          ...glowStyle,
          ...blurStyle,
          borderColor:  (s.borderColor as string) ?? 'var(--nd-border)',
          borderWidth:  `${(s.borderWidth as number) ?? 1}px`,
          borderStyle:  'solid',
          borderRadius: `${(s.borderRadius as number) ?? 10}px`,
          opacity:      (s.opacity as number) ?? 1,
          outline:      isSelected ? '2px solid var(--nd-primary)' : 'none',
          outlineOffset: '2px',
        }}
        onClick={onClick}
      >
        {children}
      </div>
    );
  },
  (prev, next) => {
    // Custom comparison — re-render only when relevant props change
    return (
      prev.isSelected === next.isSelected &&
      prev.widget.id  === next.widget.id  &&
      prev.widget.title === next.widget.title &&
      computeStyleString(prev.widget) === computeStyleString(next.widget) &&
      JSON.stringify(prev.widget.fieldMapping) === JSON.stringify(next.widget.fieldMapping) &&
      prev.widget.datasetId === next.widget.datasetId
    );
  }
);
