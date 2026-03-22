'use client';

import {
  memo, useRef, useState, useCallback,
  useEffect, type CSSProperties,
} from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronUp, ChevronDown } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface VirtualColumn<T = Record<string, unknown>> {
  id:        string;
  header:    string;
  width?:    number;
  minWidth?: number;
  accessorFn: (row: T) => unknown;
  cellFn?:    (value: unknown, row: T) => React.ReactNode;
  align?:    'left' | 'right' | 'center';
  sortable?: boolean;
}

interface VirtualTableProps<T = Record<string, unknown>> {
  data:         T[];
  columns:      VirtualColumn<T>[];
  rowHeight?:   number;
  overscan?:    number;
  onRowClick?:  (row: T, index: number) => void;
  selectedIds?: Set<string>;
  getRowId?:    (row: T) => string;
  isLoading?:   boolean;
  emptyMessage?: string;
  stickyHeader?: boolean;
  striped?:      boolean;
  compact?:      boolean;
}

// ─── Memoized Cell ────────────────────────────────────────────────────────────
const MemoCell = memo(function MemoCell({
  value, col, row,
}: {
  value:   unknown;
  col:     VirtualColumn;
  row:     Record<string, unknown>;
}) {
  if (col.cellFn) return <>{col.cellFn(value, row)}</>;
  if (value == null) return <span style={{ color: 'var(--nd-border)' }}>—</span>;
  if (typeof value === 'boolean') {
    return (
      <span style={{ color: value ? 'var(--nd-success)' : 'var(--nd-danger)' }}>
        {value ? '✓' : '✗'}
      </span>
    );
  }
  return <>{String(value)}</>;
});

// ─── Memoized Row ─────────────────────────────────────────────────────────────
const MemoRow = memo(function MemoRow({
  row, columns, style, isSelected, isEven, isCompact, onClick,
}: {
  row:        Record<string, unknown>;
  columns:    VirtualColumn[];
  style:      CSSProperties;
  isSelected: boolean;
  isEven:     boolean;
  isCompact:  boolean;
  onClick?:   () => void;
}) {
  return (
    <div
      className="flex items-center transition-colors duration-100"
      style={{
        ...style,
        background: isSelected
          ? 'var(--nd-primary-dim)'
          : isEven
            ? 'transparent'
            : 'color-mix(in srgb, var(--nd-panel-2) 40%, transparent)',
        borderBottom: '1px solid var(--nd-border)',
        cursor: onClick ? 'pointer' : 'default',
      }}
      onClick={onClick}
      onMouseEnter={(e) => {
        if (!isSelected) (e.currentTarget as HTMLDivElement).style.background =
          'color-mix(in srgb, var(--nd-primary-dim) 40%, transparent)';
      }}
      onMouseLeave={(e) => {
        if (!isSelected) (e.currentTarget as HTMLDivElement).style.background =
          isEven ? 'transparent' : 'color-mix(in srgb, var(--nd-panel-2) 40%, transparent)';
      }}
    >
      {columns.map((col) => (
        <div
          key={col.id}
          className="flex-none overflow-hidden text-ellipsis whitespace-nowrap text-xs"
          style={{
            width:     col.width ?? 140,
            minWidth:  col.minWidth ?? 60,
            padding:   isCompact ? '0 8px' : '0 12px',
            textAlign: col.align ?? 'left',
            color:     'var(--nd-text)',
            fontFamily: typeof col.accessorFn({} as Record<string, unknown>) === 'number'
              ? 'var(--font-mono)' : 'inherit',
          }}
        >
          <MemoCell value={col.accessorFn(row)} col={col} row={row} />
        </div>
      ))}
    </div>
  );
});

// ─── VirtualTable ─────────────────────────────────────────────────────────────
export const VirtualTable = memo(function VirtualTable<T extends Record<string, unknown>>({
  data,
  columns,
  rowHeight   = 36,
  overscan    = 12,
  onRowClick,
  selectedIds,
  getRowId,
  isLoading   = false,
  emptyMessage = 'No rows',
  stickyHeader = true,
  striped      = true,
  compact      = false,
}: VirtualTableProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null);
  const [sortCol,  setSortCol]  = useState<string | null>(null);
  const [sortDir,  setSortDir]  = useState<'asc' | 'desc'>('asc');

  // Sorting
  const sorted = [...data].sort((a, b) => {
    if (!sortCol) return 0;
    const col  = columns.find((c) => c.id === sortCol);
    if (!col || !col.sortable) return 0;
    const va = col.accessorFn(a);
    const vb = col.accessorFn(b);
    const cmp = typeof va === 'number' && typeof vb === 'number'
      ? va - vb
      : String(va ?? '').localeCompare(String(vb ?? ''));
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const virtualizer = useVirtualizer({
    count:       sorted.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan,
  });

  const toggleSort = useCallback((colId: string) => {
    if (sortCol === colId) {
      setSortDir((d) => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(colId);
      setSortDir('asc');
    }
  }, [sortCol]);

  if (isLoading) {
    return (
      <div className="h-full p-4 space-y-2">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="nd-skeleton h-9 rounded"
            style={{ width: `${60 + (i % 3) * 15}%` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div
        className="flex-none flex items-center"
        style={{
          borderBottom:  '2px solid var(--nd-border)',
          background:    'var(--nd-panel)',
          position:      stickyHeader ? 'sticky' : 'relative',
          top:           0,
          zIndex:        2,
          height:        compact ? 32 : 38,
        }}
      >
        {columns.map((col) => (
          <div
            key={col.id}
            className="flex-none flex items-center gap-1 overflow-hidden"
            style={{
              width:    col.width ?? 140,
              minWidth: col.minWidth ?? 60,
              padding:  compact ? '0 8px' : '0 12px',
              cursor:   col.sortable ? 'pointer' : 'default',
              userSelect: 'none',
            }}
            onClick={() => col.sortable && toggleSort(col.id)}
          >
            <span
              className="text-xs font-semibold uppercase tracking-wider truncate"
              style={{ color: sortCol === col.id ? 'var(--nd-primary)' : 'var(--nd-muted)' }}
            >
              {col.header}
            </span>
            {col.sortable && sortCol === col.id && (
              sortDir === 'asc'
                ? <ChevronUp size={10} style={{ color: 'var(--nd-primary)', flexShrink: 0 }} />
                : <ChevronDown size={10} style={{ color: 'var(--nd-primary)', flexShrink: 0 }} />
            )}
          </div>
        ))}
      </div>

      {/* Rows */}
      {sorted.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs" style={{ color: 'var(--nd-muted)' }}>
          {emptyMessage}
        </div>
      ) : (
        <div ref={parentRef} className="flex-1 overflow-auto">
          <div
            style={{
              height:   virtualizer.getTotalSize(),
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((vRow) => {
              const row    = sorted[vRow.index] as T;
              const rowId  = getRowId ? getRowId(row) : String(vRow.index);
              const isSel  = selectedIds?.has(rowId) ?? false;

              return (
                <MemoRow
                  key={vRow.key}
                  row={row as Record<string, unknown>}
                  columns={columns as VirtualColumn[]}
                  style={{
                    position: 'absolute',
                    top:      0,
                    left:     0,
                    width:    '100%',
                    height:   vRow.size,
                    transform: `translateY(${vRow.start}px)`,
                  }}
                  isSelected={isSel}
                  isEven={vRow.index % 2 === 0}
                  isCompact={compact}
                  onClick={onRowClick ? () => onRowClick(row, vRow.index) : undefined}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}) as <T extends Record<string, unknown>>(props: VirtualTableProps<T>) => JSX.Element;
