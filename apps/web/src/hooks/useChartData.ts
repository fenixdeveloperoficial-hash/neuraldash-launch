import { useQuery } from '@tanstack/react-query';
import { datasetsApi } from '@/lib/api';
import { evaluateFormula } from '@/lib/formulaEngine';
import type { Widget, DatasetRow, Dataset } from '@neuraldash/types';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ChartData {
  categories: string[];
  series:     Array<{ name: string; data: number[] }>;
  rawRows:    DatasetRow[];
  isLoading:  boolean;
  isEmpty:    boolean;
}

interface PieData {
  data:      Array<{ name: string; value: number }>;
  isLoading: boolean;
  isEmpty:   boolean;
}

interface MetricData {
  value:         number | string;
  previous:      number | null;
  trend:         'up' | 'down' | 'flat';
  changePercent: number;
  isLoading:     boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function coerceNumber(val: unknown): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (typeof val === 'string') {
    const n = parseFloat(val.replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  return 0;
}

function coerceString(val: unknown): string {
  if (val == null) return '';
  return String(val);
}

/**
 * Resolve a field value from a data row, evaluating formula columns if needed.
 * Dataset columns are passed so we can detect formula type for a field name.
 */
function resolveField(
  row:     Record<string, unknown>,
  field:   string,
  columns: Dataset['columns'],
): unknown {
  const col = columns.find((c) => c.name === field);
  if (col?.type === 'formula' && col.formula) {
    return evaluateFormula(col.formula, row);
  }
  return row[field];
}

// ─── useChartData ─────────────────────────────────────────────────────────────
export function useChartData(widget: Widget): ChartData {
  const { datasetId, fieldMapping } = widget;

  const { data: dataset } = useQuery({
    queryKey: ['dataset', datasetId],
    queryFn:  () => datasetsApi.get(datasetId!),
    enabled:  !!datasetId,
    staleTime: 1000 * 60,
  });

  const { data: rowsResponse, isLoading } = useQuery({
    queryKey: ['dataset-rows', datasetId, 'chart'],
    queryFn:  () => datasetsApi.getRows(datasetId!, { page: 1, pageSize: 500 }),
    enabled:  !!datasetId,
    staleTime: 1000 * 30,
  });

  const rawRows = rowsResponse?.rows ?? [];
  const columns = dataset?.columns ?? [];

  if (!datasetId || rawRows.length === 0) {
    return {
      categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      series:     [{ name: 'Sample', data: [42, 68, 53, 85, 61, 92] }],
      rawRows:    [],
      isLoading,
      isEmpty:    true,
    };
  }

  const rows    = rawRows.map((r) => r.data);
  const xField  = fieldMapping.xAxis;
  const yField  = fieldMapping.yAxis;

  const categories = xField
    ? rows.map((r) => coerceString(resolveField(r, xField, columns)))
    : rows.map((_, i) => String(i + 1));

  const seriesField = fieldMapping.series;
  if (seriesField) {
    const groups = new Map<string, number[]>();
    rows.forEach((r, rowIdx) => {
      const key = coerceString(resolveField(r, seriesField, columns));
      const val = yField ? coerceNumber(resolveField(r, yField, columns)) : 0;
      if (!groups.has(key)) groups.set(key, new Array(rows.length).fill(0));
      groups.get(key)![rowIdx] = val;
    });
    return {
      categories,
      series:   Array.from(groups.entries()).map(([name, data]) => ({ name, data })),
      rawRows,
      isLoading,
      isEmpty:  false,
    };
  }

  const values = rows.map((r) =>
    yField ? coerceNumber(resolveField(r, yField, columns)) : 0
  );

  return {
    categories,
    series:   [{ name: yField ?? 'Value', data: values }],
    rawRows,
    isLoading,
    isEmpty:  false,
  };
}

// ─── usePieData ───────────────────────────────────────────────────────────────
export function usePieData(widget: Widget): PieData {
  const { datasetId, fieldMapping } = widget;

  const { data: dataset } = useQuery({
    queryKey: ['dataset', datasetId],
    queryFn:  () => datasetsApi.get(datasetId!),
    enabled:  !!datasetId,
    staleTime: 1000 * 60,
  });

  const { data: rowsResponse, isLoading } = useQuery({
    queryKey: ['dataset-rows', datasetId, 'pie'],
    queryFn:  () => datasetsApi.getRows(datasetId!, { page: 1, pageSize: 500 }),
    enabled:  !!datasetId,
    staleTime: 1000 * 30,
  });

  const rawRows = rowsResponse?.rows ?? [];
  const columns = dataset?.columns ?? [];

  if (!datasetId || rawRows.length === 0) {
    return {
      data: [
        { name: 'Category A', value: 38 },
        { name: 'Category B', value: 27 },
        { name: 'Category C', value: 19 },
        { name: 'Category D', value: 16 },
      ],
      isLoading,
      isEmpty: true,
    };
  }

  const labelField = fieldMapping.labelField ?? fieldMapping.xAxis;
  const valueField = fieldMapping.valueField ?? fieldMapping.yAxis;
  const rows       = rawRows.map((r) => r.data);

  return {
    data: rows.map((r) => ({
      name:  labelField
        ? coerceString(resolveField(r, labelField, columns))
        : 'Item',
      value: valueField
        ? coerceNumber(resolveField(r, valueField, columns))
        : 0,
    })),
    isLoading,
    isEmpty: false,
  };
}

// ─── useMetricData ────────────────────────────────────────────────────────────
export function useMetricData(widget: Widget): MetricData {
  const { datasetId, fieldMapping, config } = widget;

  const { data: dataset } = useQuery({
    queryKey: ['dataset', datasetId],
    queryFn:  () => datasetsApi.get(datasetId!),
    enabled:  !!datasetId,
    staleTime: 1000 * 60,
  });

  const { data: rowsResponse, isLoading } = useQuery({
    queryKey: ['dataset-rows', datasetId, 'metric'],
    queryFn:  () => datasetsApi.getRows(datasetId!, { page: 1, pageSize: 1000 }),
    enabled:  !!datasetId,
    staleTime: 1000 * 30,
  });

  if (!datasetId || !rowsResponse?.rows.length) {
    return { value: '—', previous: null, trend: 'flat', changePercent: 0, isLoading };
  }

  const columns  = dataset?.columns ?? [];
  const rows     = rowsResponse.rows.map((r) => r.data);
  const field    = fieldMapping.valueField ?? fieldMapping.yAxis;
  const aggMode  = (config as Record<string, string>)?.aggregation ?? 'last';

  const values = field
    ? rows
        .map((r) => coerceNumber(resolveField(r, field, columns)))
        .filter((n) => !isNaN(n))
    : [];

  let value = 0;
  switch (aggMode) {
    case 'sum':   value = values.reduce((a, b) => a + b, 0); break;
    case 'avg':   value = values.reduce((a, b) => a + b, 0) / (values.length || 1); break;
    case 'min':   value = values.length ? Math.min(...values) : 0; break;
    case 'max':   value = values.length ? Math.max(...values) : 0; break;
    case 'count': value = values.length; break;
    default:      value = values[values.length - 1] ?? 0;
  }

  const previous      = values.length >= 2 ? values[values.length - 2] : null;
  const changePercent = previous != null && previous !== 0
    ? ((value - previous) / Math.abs(previous)) * 100
    : 0;

  return {
    value,
    previous,
    trend:         changePercent > 0.5 ? 'up' : changePercent < -0.5 ? 'down' : 'flat',
    changePercent,
    isLoading,
  };
}
