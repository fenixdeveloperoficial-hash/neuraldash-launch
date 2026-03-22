// Shared ECharts configuration factory with NeuralDash theme

export const CHART_COLORS = [
  '#7B3FF2', '#00E5FF', '#FF2E88', '#10B981',
  '#F59E0B', '#8B5CF6', '#06B6D4', '#EF4444',
  '#84CC16', '#F97316',
];

export function baseChartTheme() {
  return {
    backgroundColor: 'transparent',
    textStyle: {
      fontFamily: 'DM Sans, system-ui, sans-serif',
      color: 'var(--nd-muted, #6B7280)',
    },
    color: CHART_COLORS,
  };
}

export function baseGrid(opts: { top?: number; right?: number; bottom?: number; left?: number } = {}) {
  return {
    top:    opts.top    ?? 16,
    right:  opts.right  ?? 12,
    bottom: opts.bottom ?? 32,
    left:   opts.left   ?? 48,
    containLabel: true,
  };
}

export function baseXAxis(categories: string[]) {
  return {
    type: 'category' as const,
    data: categories,
    axisLine:  { lineStyle: { color: '#1E1E35' } },
    axisTick:  { show: false },
    axisLabel: { color: '#6B7280', fontSize: 11, interval: 'auto' },
  };
}

export function baseYAxis() {
  return {
    type: 'value' as const,
    splitLine: { lineStyle: { color: '#1E1E35', type: 'dashed' as const } },
    axisLabel: { color: '#6B7280', fontSize: 11 },
    axisLine:  { show: false },
    axisTick:  { show: false },
  };
}

export function baseTooltip() {
  return {
    trigger: 'axis' as const,
    backgroundColor: '#0F0F1A',
    borderColor:     '#1E1E35',
    borderWidth:     1,
    textStyle:       { color: '#EAEAF0', fontSize: 12 },
    axisPointer:     { type: 'line' as const, lineStyle: { color: '#7B3FF2', type: 'dashed' as const } },
  };
}

export function baseLegend() {
  return {
    top:       'auto',
    textStyle: { color: '#9CA3AF', fontSize: 11 },
    icon:      'circle',
    itemWidth:  8,
    itemHeight: 8,
  };
}

export function formatValue(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
