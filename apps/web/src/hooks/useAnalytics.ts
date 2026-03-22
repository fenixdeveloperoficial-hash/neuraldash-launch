'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { datasetsApi } from '@/lib/api';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface TrendPoint { x: string; y: number }
export interface KPIResult {
  value:         number;
  previous:      number;
  change:        number;
  changePct:     number;
  trend:         'up' | 'down' | 'flat';
  sparkline:     TrendPoint[];
  min:           number;
  max:           number;
  avg:           number;
  sum:           number;
}

// ─── useKPI ───────────────────────────────────────────────────────────────────
export function useKPI(datasetId: string | undefined, field: string | undefined): KPIResult {
  const { data } = useQuery({
    queryKey: ['kpi', datasetId, field],
    queryFn:  () => datasetsApi.getRows(datasetId!, { page: 1, pageSize: 1000 }),
    enabled:  !!(datasetId && field),
    staleTime: 1000 * 30,
  });

  return useMemo(() => {
    const empty: KPIResult = { value: 0, previous: 0, change: 0, changePct: 0, trend: 'flat', sparkline: [], min: 0, max: 0, avg: 0, sum: 0 };
    if (!data?.rows.length || !field) return empty;

    const nums = data.rows
      .map((r) => Number(r.data[field] ?? 0))
      .filter((n) => !isNaN(n));

    if (!nums.length) return empty;

    const value    = nums[nums.length - 1];
    const previous = nums.length > 1 ? nums[nums.length - 2] : 0;
    const change   = value - previous;
    const changePct = previous !== 0 ? (change / Math.abs(previous)) * 100 : 0;
    const sum      = nums.reduce((a, b) => a + b, 0);
    const avg      = sum / nums.length;
    const min      = Math.min(...nums);
    const max      = Math.max(...nums);

    const sparkline: TrendPoint[] = nums.slice(-12).map((y, i) => ({
      x: String(i), y,
    }));

    return {
      value, previous, change, changePct,
      trend: changePct > 0.5 ? 'up' : changePct < -0.5 ? 'down' : 'flat',
      sparkline, min, max, avg, sum,
    };
  }, [data, field]);
}

// ─── useFunnel ────────────────────────────────────────────────────────────────
export interface FunnelStage { name: string; value: number; pct: number; dropOff: number }

export function useFunnel(stages: Array<{ label: string; value: number }>): FunnelStage[] {
  return useMemo(() => {
    if (!stages.length) return [];
    const top = stages[0].value || 1;
    return stages.map((s, i) => ({
      name:    s.label,
      value:   s.value,
      pct:     (s.value / top) * 100,
      dropOff: i > 0
        ? ((stages[i - 1].value - s.value) / stages[i - 1].value) * 100
        : 0,
    }));
  }, [stages]);
}

// ─── useTimeSeriesStats ────────────────────────────────────────────────────────
export interface TimeSeriesStats {
  growth7d:  number;
  growth30d: number;
  peak:      { x: string; y: number } | null;
  valley:    { x: string; y: number } | null;
  movingAvg: number[];
}

export function useTimeSeriesStats(points: TrendPoint[]): TimeSeriesStats {
  return useMemo(() => {
    if (points.length < 2) {
      return { growth7d: 0, growth30d: 0, peak: null, valley: null, movingAvg: [] };
    }

    const vals = points.map((p) => p.y);
    const last  = vals[vals.length - 1];
    const l7    = vals[Math.max(0, vals.length - 8)];
    const l30   = vals[Math.max(0, vals.length - 31)];

    const growth7d  = l7  !== 0 ? ((last - l7)  / Math.abs(l7))  * 100 : 0;
    const growth30d = l30 !== 0 ? ((last - l30) / Math.abs(l30)) * 100 : 0;

    const maxIdx = vals.indexOf(Math.max(...vals));
    const minIdx = vals.indexOf(Math.min(...vals));

    // 5-period moving average
    const movingAvg = vals.map((_, i) => {
      const window = vals.slice(Math.max(0, i - 4), i + 1);
      return window.reduce((a, b) => a + b, 0) / window.length;
    });

    return {
      growth7d,
      growth30d,
      peak:   points[maxIdx] ?? null,
      valley: points[minIdx] ?? null,
      movingAvg,
    };
  }, [points]);
}

// ─── Sparkline SVG component (no deps, pure SVG) ─────────────────────────────
interface SparklineProps {
  data:     number[];
  width?:   number;
  height?:  number;
  color?:   string;
  fill?:    boolean;
  strokeWidth?: number;
}

export function Sparkline({
  data, width = 80, height = 32, color = 'var(--nd-primary)',
  fill = true, strokeWidth = 1.5,
}: SparklineProps) {
  const points = useMemo(() => {
    if (data.length < 2) return { path: '', fillPath: '' };
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const step = width / (data.length - 1);
    const pad  = 2;

    const coords = data.map((v, i) => ({
      x: i * step,
      y: height - pad - ((v - min) / range) * (height - pad * 2),
    }));

    const path = coords.map((p, i) =>
      `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`
    ).join(' ');

    const fillPath = `${path} L${(data.length - 1) * step},${height} L0,${height} Z`;

    return { path, fillPath };
  }, [data, width, height]);

  if (data.length < 2) return null;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={color} stopOpacity={0.35} />
          <stop offset="100%" stopColor={color} stopOpacity={0}    />
        </linearGradient>
      </defs>
      {fill && (
        <path d={points.fillPath} fill="url(#spark-fill)" />
      )}
      <path
        d={points.path}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
