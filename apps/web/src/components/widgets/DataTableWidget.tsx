'use client';

import { useMemo, useState } from 'react';
import {
  useReactTable, getCoreRowModel, getSortedRowModel,
  getFilteredRowModel, flexRender,
  type ColumnDef, type SortingState,
} from '@tanstack/react-table';
import { useQuery } from '@tanstack/react-query';
import { datasetsApi } from '@/lib/api';
import type { Widget } from '@neuraldash/types';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';

interface DataTableWidgetProps {
  widget: Widget;
}

export function DataTableWidget({ widget }: DataTableWidgetProps) {
  const { datasetId } = widget;
  const [sorting, setSorting] = useState<SortingState>([]);

  const { data: dataset } = useQuery({
    queryKey: ['dataset', datasetId],
    queryFn: () => datasetsApi.get(datasetId!),
    enabled: !!datasetId,
  });

  const { data: rowsResponse, isLoading } = useQuery({
    queryKey: ['dataset-rows', datasetId, 'table'],
    queryFn: () => datasetsApi.getRows(datasetId!, { page: 1, pageSize: 200 }),
    enabled: !!datasetId,
    staleTime: 1000 * 30,
  });

  const tableData = useMemo(
    () => rowsResponse?.rows.map((r) => r.data) ?? [],
    [rowsResponse]
  );

  const columns: ColumnDef<Record<string, unknown>>[] = useMemo(() => {
    if (!dataset?.columns) return [];
    return dataset.columns.map((col) => ({
      id:         col.id,
      accessorKey: col.name,
      header:     col.name,
      cell:       ({ getValue }) => {
        const v = getValue();
        if (v == null) return <span style={{ color: 'var(--nd-muted)' }}>—</span>;
        if (typeof v === 'boolean') return v ? '✓' : '✗';
        return String(v);
      },
    }));
  }, [dataset]);

  const table = useReactTable({
    data:                tableData,
    columns,
    state:               { sorting },
    onSortingChange:     setSorting,
    getCoreRowModel:     getCoreRowModel(),
    getSortedRowModel:   getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  if (!datasetId) {
    return (
      <div className="h-full flex items-center justify-center text-xs" style={{ color: 'var(--nd-muted)' }}>
        No dataset connected — select one in the right panel
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="h-full p-3 flex flex-col gap-2">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="nd-skeleton h-8 rounded" />
        ))}
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <table className="w-full text-xs border-collapse">
        <thead style={{ background: 'var(--nd-panel-2)', position: 'sticky', top: 0, zIndex: 1 }}>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => (
                <th
                  key={header.id}
                  className="nd-sheet-header px-3 py-2 text-left"
                  style={{ borderBottom: '1px solid var(--nd-border)', cursor: header.column.getCanSort() ? 'pointer' : 'default' }}
                  onClick={header.column.getToggleSortingHandler()}
                >
                  <div className="flex items-center gap-1">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {{
                      asc:  <ChevronUp size={11} style={{ color: 'var(--nd-primary)' }} />,
                      desc: <ChevronDown size={11} style={{ color: 'var(--nd-primary)' }} />,
                    }[header.column.getIsSorted() as string] ?? (
                      header.column.getCanSort()
                        ? <ChevronsUpDown size={11} style={{ color: 'var(--nd-border)' }} />
                        : null
                    )}
                  </div>
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row, ri) => (
            <tr
              key={row.id}
              style={{ background: ri % 2 === 0 ? 'transparent' : 'var(--nd-panel-2)' }}
              className="transition-colors hover:brightness-110"
            >
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  className="px-3 py-1.5 truncate max-w-[180px]"
                  style={{
                    borderBottom: '1px solid var(--nd-border)',
                    color: 'var(--nd-text)',
                  }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.getRowModel().rows.length === 0 && (
        <div className="py-8 text-center text-xs" style={{ color: 'var(--nd-muted)' }}>No rows found</div>
      )}
    </div>
  );
}
