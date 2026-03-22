'use client';

import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { Widget } from '@neuraldash/types';
import { useChartData } from '@/hooks/useChartData';
import {
  CHART_COLORS, baseGrid, baseXAxis, baseYAxis,
  baseTooltip, baseLegend,
} from '@/lib/echarts';
import { ChartSkeleton } from './ChartSkeleton';

interface BarChartWidgetProps {
  widget: Widget;
}

export function BarChartWidget({ widget }: BarChartWidgetProps) {
  const { categories, series, isLoading, isEmpty } = useChartData(widget);
  const cfg = widget.config as Record<string, unknown>;

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    color: CHART_COLORS,
    grid: baseGrid(),
    tooltip: {
      ...baseTooltip(),
      formatter: (params: unknown) => {
        if (!Array.isArray(params)) return '';
        return `<div style="padding:4px 0">
          <strong style="color:#EAEAF0">${params[0].axisValue}</strong>
          ${params.map((p: { marker: string; seriesName: string; value: unknown }) =>
            `<div style="margin-top:4px">${p.marker} ${p.seriesName}: <strong>${p.value}</strong></div>`
          ).join('')}
        </div>`;
      },
    },
    legend: series.length > 1 ? baseLegend() : { show: false },
    xAxis: baseXAxis(categories),
    yAxis: baseYAxis(),
    series: series.map((s, i) => ({
      name: s.name,
      type: 'bar',
      data: s.data,
      barMaxWidth:  cfg?.barMaxWidth  ?? 40,
      barGap:       cfg?.barGap       ?? '15%',
      borderRadius: cfg?.rounded ? [6, 6, 0, 0] : [2, 2, 0, 0],
      itemStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: CHART_COLORS[i % CHART_COLORS.length] },
            { offset: 1, color: CHART_COLORS[i % CHART_COLORS.length] + '66' },
          ],
        },
      },
      emphasis: {
        itemStyle: { brightness: 0.2 },
      },
      label: cfg?.showLabels ? {
        show:     true,
        position: 'top',
        color:    '#9CA3AF',
        fontSize: 10,
      } : { show: false },
      animationDelay: (idx: number) => idx * 30,
    })),
    animationEasing:          'elasticOut',
    animationDelayUpdate:     (idx: number) => idx * 5,
  }), [categories, series, cfg]);

  if (isLoading) return <ChartSkeleton />;

  return (
    <div className="relative h-full">
      {isEmpty && (
        <div className="absolute top-2 right-2 z-10">
          <span className="nd-badge nd-badge-warning text-xs">Sample data</span>
        </div>
      )}
      <ReactECharts
        option={option}
        style={{ height: '100%', width: '100%' }}
        opts={{ renderer: 'canvas' }}
        notMerge
        lazyUpdate
      />
    </div>
  );
}
