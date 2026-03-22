'use client';

import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { Widget } from '@neuraldash/types';
import { useChartData, usePieData } from '@/hooks/useChartData';
import {
  CHART_COLORS, baseGrid, baseXAxis, baseYAxis,
  baseTooltip, baseLegend,
} from '@/lib/echarts';
import { ChartSkeleton } from './ChartSkeleton';

// ─── LINE CHART ──────────────────────────────────────────────────────────────
export function LineChartWidget({ widget }: { widget: Widget }) {
  const { categories, series, isLoading, isEmpty } = useChartData(widget);
  const cfg = widget.config as Record<string, unknown>;

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    color: CHART_COLORS,
    grid: baseGrid(),
    tooltip: { ...baseTooltip(), trigger: 'axis' as const },
    legend: series.length > 1 ? baseLegend() : { show: false },
    xAxis: baseXAxis(categories),
    yAxis: baseYAxis(),
    series: series.map((s, i) => ({
      name: s.name,
      type: 'line',
      data: s.data,
      smooth:    cfg?.smooth ?? true,
      symbol:    'circle',
      symbolSize: 5,
      lineStyle: { width: 2.5, color: CHART_COLORS[i % CHART_COLORS.length] },
      itemStyle: { color: CHART_COLORS[i % CHART_COLORS.length] },
      emphasis:  { scale: true },
    })),
    animationEasing: 'cubicOut',
  }), [categories, series, cfg]);

  if (isLoading) return <ChartSkeleton />;
  return (
    <div className="relative h-full">
      {isEmpty && <span className="absolute top-2 right-2 nd-badge nd-badge-warning text-xs z-10">Sample data</span>}
      <ReactECharts option={option} style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} notMerge lazyUpdate />
    </div>
  );
}

// ─── AREA CHART ──────────────────────────────────────────────────────────────
export function AreaChartWidget({ widget }: { widget: Widget }) {
  const { categories, series, isLoading, isEmpty } = useChartData(widget);

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    color: CHART_COLORS,
    grid: baseGrid(),
    tooltip: { ...baseTooltip(), trigger: 'axis' as const },
    legend: series.length > 1 ? baseLegend() : { show: false },
    xAxis: baseXAxis(categories),
    yAxis: baseYAxis(),
    series: series.map((s, i) => ({
      name: s.name,
      type: 'line',
      data: s.data,
      smooth: true,
      symbol: 'none',
      lineStyle: { width: 2, color: CHART_COLORS[i % CHART_COLORS.length] },
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: CHART_COLORS[i % CHART_COLORS.length] + 'AA' },
            { offset: 1, color: CHART_COLORS[i % CHART_COLORS.length] + '05' },
          ],
        },
      },
    })),
  }), [categories, series]);

  if (isLoading) return <ChartSkeleton />;
  return (
    <div className="relative h-full">
      {isEmpty && <span className="absolute top-2 right-2 nd-badge nd-badge-warning text-xs z-10">Sample data</span>}
      <ReactECharts option={option} style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} notMerge lazyUpdate />
    </div>
  );
}

// ─── PIE CHART ───────────────────────────────────────────────────────────────
export function PieChartWidget({ widget }: { widget: Widget }) {
  const { data, isLoading, isEmpty } = usePieData(widget);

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
    legend: { ...baseLegend(), orient: 'vertical' as const, right: 8, top: 'center' },
    series: [{
      type: 'pie',
      radius: ['0%', '68%'],
      center: ['42%', '50%'],
      data,
      itemStyle: { borderRadius: 4, borderColor: '#0F0F1A', borderWidth: 2 },
      label: { show: false },
      emphasis: {
        itemStyle: { shadowBlur: 12, shadowColor: 'rgba(0,0,0,0.5)' },
        label:     { show: true, fontSize: 13, fontWeight: 'bold', color: '#EAEAF0' },
      },
      animationType:   'scale',
      animationEasing: 'elasticOut',
    }],
  }), [data]);

  if (isLoading) return <ChartSkeleton />;
  return (
    <div className="relative h-full">
      {isEmpty && <span className="absolute top-2 right-2 nd-badge nd-badge-warning text-xs z-10">Sample data</span>}
      <ReactECharts option={option} style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} notMerge lazyUpdate />
    </div>
  );
}

// ─── DONUT CHART ─────────────────────────────────────────────────────────────
export function DonutChartWidget({ widget }: { widget: Widget }) {
  const { data, isLoading, isEmpty } = usePieData(widget);
  const total = data.reduce((a, d) => a + d.value, 0);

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
    legend: { ...baseLegend(), orient: 'vertical' as const, right: 8, top: 'center' },
    graphic: [{
      type: 'text',
      left: '38%',
      top: '45%',
      style: {
        text: total.toLocaleString(),
        textAlign: 'center',
        fill: '#EAEAF0',
        fontSize: 22,
        fontWeight: 'bold',
        fontFamily: 'DM Sans',
      },
      z: 100,
    }, {
      type: 'text',
      left: '38%',
      top: '57%',
      style: {
        text: 'Total',
        textAlign: 'center',
        fill: '#6B7280',
        fontSize: 11,
      },
    }],
    series: [{
      type: 'pie',
      radius: ['52%', '72%'],
      center: ['40%', '50%'],
      data,
      itemStyle: { borderRadius: 6, borderColor: '#0F0F1A', borderWidth: 3 },
      label:     { show: false },
      emphasis:  { itemStyle: { shadowBlur: 12, shadowColor: 'rgba(0,0,0,0.5)' } },
    }],
  }), [data, total]);

  if (isLoading) return <ChartSkeleton />;
  return (
    <div className="relative h-full">
      {isEmpty && <span className="absolute top-2 right-2 nd-badge nd-badge-warning text-xs z-10">Sample data</span>}
      <ReactECharts option={option} style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} notMerge lazyUpdate />
    </div>
  );
}

// ─── RADAR CHART ─────────────────────────────────────────────────────────────
export function RadarChartWidget({ widget }: { widget: Widget }) {
  const { categories, series, isLoading, isEmpty } = useChartData(widget);

  const indicators = categories.map((name) => ({
    name,
    max: Math.max(...series.flatMap((s) => s.data)) * 1.2 || 100,
  }));

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    color: CHART_COLORS,
    tooltip: {
      backgroundColor: '#0F0F1A',
      borderColor: '#1E1E35',
      textStyle: { color: '#EAEAF0', fontSize: 12 },
    },
    radar: {
      indicator: indicators,
      shape:     'circle',
      splitNumber: 4,
      axisName:  { color: '#9CA3AF', fontSize: 11 },
      splitLine: { lineStyle: { color: '#1E1E35' } },
      splitArea: { areaStyle: { color: ['#1E1E3520', '#1E1E3510'] } },
      axisLine:  { lineStyle: { color: '#1E1E35' } },
    },
    series: series.map((s, i) => ({
      type: 'radar',
      name: s.name,
      data: [{ value: s.data, name: s.name }],
      lineStyle:  { width: 2, color: CHART_COLORS[i % CHART_COLORS.length] },
      itemStyle:  { color: CHART_COLORS[i % CHART_COLORS.length] },
      areaStyle:  { color: CHART_COLORS[i % CHART_COLORS.length] + '30' },
      symbol:     'circle',
      symbolSize: 5,
    })),
  }), [indicators, series]);

  if (isLoading) return <ChartSkeleton />;
  return (
    <div className="relative h-full">
      {isEmpty && <span className="absolute top-2 right-2 nd-badge nd-badge-warning text-xs z-10">Sample data</span>}
      <ReactECharts option={option} style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} notMerge lazyUpdate />
    </div>
  );
}
