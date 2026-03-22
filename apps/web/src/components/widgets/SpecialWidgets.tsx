'use client';

import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { Widget } from '@neuraldash/types';
import { useMetricData, useChartData } from '@/hooks/useChartData';
import { CHART_COLORS, formatValue } from '@/lib/echarts';
import { ChartSkeleton } from './ChartSkeleton';

// ─── METRIC CARD ─────────────────────────────────────────────────────────────
export function MetricCardWidget({ widget }: { widget: Widget }) {
  const { value, trend, changePercent, isLoading } = useMetricData(widget);
  const cfg = widget.config as Record<string, string>;

  if (isLoading) return <ChartSkeleton rows={2} />;

  const TrendIcon =
    trend === 'up'   ? TrendingUp   :
    trend === 'down' ? TrendingDown : Minus;

  const trendColor =
    trend === 'up'   ? 'var(--nd-success)' :
    trend === 'down' ? 'var(--nd-danger)'  : 'var(--nd-muted)';

  const displayValue = typeof value === 'number' ? formatValue(value) : value;
  const prefix = cfg?.prefix ?? '';
  const suffix = cfg?.suffix ?? '';

  return (
    <div className="flex flex-col h-full items-start justify-center px-5 gap-2">
      <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--nd-muted)' }}>
        {cfg?.label ?? widget.title}
      </p>
      <div className="flex items-baseline gap-2">
        {prefix && <span className="text-lg font-semibold" style={{ color: 'var(--nd-muted)' }}>{prefix}</span>}
        <span
          className="text-4xl font-bold tracking-tight"
          style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
        >
          {displayValue}
        </span>
        {suffix && <span className="text-lg font-semibold" style={{ color: 'var(--nd-muted)' }}>{suffix}</span>}
      </div>
      {trend !== 'flat' && (
        <div className="flex items-center gap-1 text-xs font-semibold" style={{ color: trendColor }}>
          <TrendIcon size={13} />
          <span>{Math.abs(changePercent).toFixed(1)}% vs previous</span>
        </div>
      )}
      {/* Sparkline bar */}
      <div
        className="w-full h-0.5 rounded-full mt-1"
        style={{ background: 'var(--nd-border)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: `${Math.min(100, Math.abs(changePercent) * 2)}%`,
            background: trendColor,
          }}
        />
      </div>
    </div>
  );
}

// ─── PROGRESS BAR ─────────────────────────────────────────────────────────────
export function ProgressBarWidget({ widget }: { widget: Widget }) {
  const { value } = useMetricData(widget);
  const cfg = widget.config as Record<string, unknown>;
  const target = Number(cfg?.target ?? 100);
  const pct = Math.min(100, (Number(value) / target) * 100);
  const color = pct >= 100 ? 'var(--nd-success)' : pct < 40 ? 'var(--nd-danger)' : 'var(--nd-primary)';

  return (
    <div className="flex flex-col h-full justify-center px-5 gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold" style={{ color: 'var(--nd-muted)' }}>{widget.title}</span>
        <span className="text-sm font-bold" style={{ color: 'var(--nd-text)' }}>
          {formatValue(Number(value))} / {formatValue(target)}
        </span>
      </div>
      <div className="w-full h-3 rounded-full" style={{ background: 'var(--nd-border)' }}>
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${pct}%`, background: color, boxShadow: `0 0 8px ${color}80` }}
        />
      </div>
      <div className="flex justify-between text-xs" style={{ color: 'var(--nd-muted)' }}>
        <span>0</span>
        <span className="font-semibold" style={{ color }}>{pct.toFixed(1)}%</span>
        <span>{formatValue(target)}</span>
      </div>
    </div>
  );
}

// ─── GAUGE
export function GaugeWidget({ widget }: { widget: Widget }) {
  const { value } = useMetricData(widget);
  const cfg = widget.config as Record<string, unknown>;
  const min = Number(cfg?.min ?? 0);
  const max = Number(cfg?.max ?? 100);

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    series: [{
      type: 'gauge',
      min, max,
      startAngle: 210,
      endAngle:   -30,
      pointer:    { length: '65%', width: 6, itemStyle: { color: '#7B3FF2' } },
      axisLine: {
        lineStyle: {
          width: 14,
          color: [
            [0.3, '#EF444460'],
            [0.7, '#F59E0B60'],
            [1.0, '#10B98160'],
          ],
        },
      },
      axisTick:  { distance: -18, splitNumber: 5, lineStyle: { width: 1, color: '#1E1E35' } },
      splitLine: { distance: -22, length: 12, lineStyle: { width: 2, color: '#1E1E35' } },
      axisLabel: { color: '#6B7280', fontSize: 10, distance: 24 },
      anchor:    { show: true, size: 10, itemStyle: { color: '#7B3FF2' } },
      data: [{ value: Number(value), name: widget.title }],
      detail: {
        valueAnimation: true,
        formatter:      (v: number) => formatValue(v),
        color:          '#EAEAF0',
        fontSize:       20,
        fontWeight:     'bold',
        offsetCenter:   [0, '60%'],
      },
      title: { color: '#6B7280', fontSize: 11, offsetCenter: [0, '80%'] },
    }],
  }), [value, min, max, widget.title]);

  return (
    <ReactECharts
      option={option}
      style={{ height: '100%', width: '100%' }}
      opts={{ renderer: 'canvas' }}
      notMerge lazyUpdate
    />
  );
}

// ─── HEATMAP ─────────────────────────────────────────────────────────────────
export function HeatmapWidget({ widget }: { widget: Widget }) {
  const { categories, series, isEmpty } = useChartData(widget);
  const days  = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = Array.from({ length: 24 }, (_, i) => `${i}h`);

  // Build stable heatmap data: real data if connected, seeded deterministic sample otherwise
  const data = useMemo(() => {
    if (!isEmpty && categories.length > 0 && series[0]) {
      // Map (x=category index, y=series index, value)
      return series.flatMap((s, si) =>
        s.data.map((val, ci) => [ci, si, val])
      );
    }
    // Deterministic sample — seeded by widget id so it doesn't flicker
    const seed = widget.id.charCodeAt(0) + widget.id.charCodeAt(1);
    return days.flatMap((_, d) =>
      hours.map((_, h) => {
        const pseudo = Math.abs(Math.sin(seed * (d * 24 + h) * 0.37)) * 100;
        return [h, d, Math.round(pseudo)];
      })
    );
  }, [isEmpty, categories, series, widget.id]);

  const xAxisData = !isEmpty && categories.length > 0 ? categories : hours;
  const yAxisData = !isEmpty && series.length > 0 ? series.map(s => s.name) : days;

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: {
      position: 'top',
      backgroundColor: '#0F0F1A',
      borderColor:     '#1E1E35',
      textStyle:       { color: '#EAEAF0', fontSize: 11 },
    },
    grid:  { top: 24, right: 8, bottom: 32, left: 48 },
    xAxis: { type: 'category', data: xAxisData, axisLabel: { color: '#6B7280', fontSize: 9 }, axisLine: { lineStyle: { color: '#1E1E35' } }, axisTick: { show: false } },
    yAxis: { type: 'category', data: yAxisData, axisLabel: { color: '#6B7280', fontSize: 11 }, axisLine: { lineStyle: { color: '#1E1E35' } }, axisTick: { show: false } },
    visualMap: {
      min: 0, max: 100,
      show: false,
      inRange: { color: ['#1E1E35', '#7B3FF2AA', '#7B3FF2'] },
    },
    series: [{
      type:       'heatmap',
      data,
      label:      { show: false },
      itemStyle:  { borderRadius: 2, borderWidth: 1, borderColor: '#07070E' },
      emphasis:   { itemStyle: { shadowBlur: 8, shadowColor: '#7B3FF280' } },
    }],
  }), [data, xAxisData, yAxisData]);

  return (
    <div className="relative h-full">
      {isEmpty && <span className="absolute top-2 right-2 nd-badge nd-badge-warning text-xs z-10">Sample data</span>}
      <ReactECharts option={option} style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} notMerge lazyUpdate />
    </div>
  );
}
export function FunnelWidget({ widget }: { widget: Widget }) {
  const { categories, series, isEmpty } = useChartData(widget);

  // Use real data if available, otherwise show labelled sample
  const funnelData = isEmpty
    ? [
        { name: 'Visitors',  value: 10000 },
        { name: 'Leads',     value: 4800  },
        { name: 'Qualified', value: 2200  },
        { name: 'Proposals', value: 950   },
        { name: 'Closed',    value: 380   },
      ]
    : categories.map((cat, i) => ({
        name:  cat,
        value: series[0]?.data[i] ?? 0,
      })).sort((a, b) => b.value - a.value);

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    color: CHART_COLORS,
    tooltip: {
      trigger: 'item' as const,
      backgroundColor: '#0F0F1A',
      borderColor: '#1E1E35',
      textStyle: { color: '#EAEAF0', fontSize: 12 },
      formatter: '{b}: {c} ({d}%)',
    },
    series: [{
      type:     'funnel',
      left:     '10%',
      width:    '80%',
      top:      8,
      bottom:   8,
      sort:     'descending',
      data:     funnelData,
      gap:      3,
      label:    { position: 'inside', color: '#EAEAF0', fontSize: 12, fontWeight: 600 },
      itemStyle:{ borderWidth: 0, borderRadius: 4 },
      emphasis: { label: { fontSize: 14 } },
    }],
  }), []);

  return (
    <div className="relative h-full">
      {isEmpty && <span className="absolute top-2 right-2 nd-badge nd-badge-warning text-xs z-10">Sample data</span>}
      <ReactECharts option={option} style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} notMerge lazyUpdate />
    </div>
  );
}

// Re-export line/area/pie/donut/radar from the other file for single import point
export { LineChartWidget, AreaChartWidget, PieChartWidget, DonutChartWidget, RadarChartWidget } from './ChartWidgets';
