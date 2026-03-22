'use client';

import {
  useState, useCallback, useRef, useEffect, useMemo,
  type KeyboardEvent, type ChangeEvent,
} from 'react';
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getFilteredRowModel,
  flexRender, type ColumnDef, type SortingState, type ColumnFiltersState,
} from '@tanstack/react-table';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Plus, Trash2, Upload, Download, Search,
  Filter, ChevronUp, ChevronDown, ChevronsUpDown,
  Type, Hash, Calendar, ToggleLeft,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Papa from 'papaparse';

import { datasetsApi } from '@/lib/api';
import type { Dataset, DatasetColumn, DatasetRow, ColumnType } from '@neuraldash/types';
import { cn } from '@/lib/utils';

// ─── Column type icons ────────────────────────────────────────────────────────
const TYPE_ICONS: Record<ColumnType, React.ElementType> = {
  text:     Type,
  number:   Hash,
  boolean:  ToggleLeft,
  date:     Calendar,
  datetime: Calendar,
  formula:  Hash,
};

const TYPE_LABELS: Record<ColumnType, string> = {
  text:     'Text',
  number:   'Number',
  boolean:  'Boolean',
  date:     'Date',
  datetime: 'Datetime',
  formula:  'Formula',
};

// ─── Editable Cell ────────────────────────────────────────────────────────────
interface EditableCellProps {
  value: unknown;
  rowIndex: number;
  column: DatasetColumn;
  datasetId: string;
  isSelected: boolean;
  onSelect: () => void;
}

function EditableCell({ value, rowIndex, column, datasetId, isSelected, onSelect }: EditableCellProps) {
  const [editing,  setEditing]  = useState(false);
  const [draft,    setDraft]    = useState('');
  const inputRef   = useRef<HTMLInputElement>(null);
  const qc         = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: (v: unknown) => datasetsApi.updateCell(datasetId, rowIndex, column.name, v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dataset-rows', datasetId] }),
    onError:   () => toast.error('Failed to update cell'),
  });

  const startEdit = () => {
    setDraft(value != null ? String(value) : '');
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const commitEdit = () => {
    setEditing(false);
    let finalVal: unknown = draft;
    if (column.type === 'number')  finalVal = parseFloat(draft) || null;
    if (column.type === 'boolean') finalVal = draft.toLowerCase() === 'true';
    if (draft !== String(value ?? '')) updateMutation.mutate(finalVal);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); commitEdit(); }
    if (e.key === 'Escape') { setEditing(false); }
  };

  const displayVal = value == null ? '' : String(value);

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
        onBlur={commitEdit}
        onKeyDown={onKeyDown}
        className="w-full h-full px-2 text-xs outline-none"
        style={{
          background: 'var(--nd-primary-dim)',
          color: 'var(--nd-text)',
          border: '2px solid var(--nd-primary)',
          fontFamily: 'var(--font-mono)',
        }}
      />
    );
  }

  return (
    <div
      className={cn(
        'w-full h-full px-2 py-1 text-xs cursor-cell truncate',
        isSelected && 'selected'
      )}
      style={{
        color:      'var(--nd-text)',
        fontFamily: column.type === 'number' || column.type === 'formula' ? 'var(--font-mono)' : 'inherit',
        textAlign:  column.type === 'number' ? 'right' : 'left',
        background: isSelected ? 'var(--nd-primary-dim)' : 'transparent',
      }}
      onDoubleClick={startEdit}
      onClick={onSelect}
    >
      {column.type === 'boolean'
        ? (value ? '✓' : '✗')
        : displayVal || <span style={{ color: 'var(--nd-border)' }}>—</span>}
    </div>
  );
}

// ─── Add Column Modal ─────────────────────────────────────────────────────────
function AddColumnModal({
  datasetId,
  onClose,
}: {
  datasetId: string;
  onClose: () => void;
}) {
  const [name,    setName]    = useState('');
  const [type,    setType]    = useState<ColumnType>('text');
  const [formula, setFormula] = useState('');
  const qc = useQueryClient();

  const addMutation = useMutation({
    mutationFn: () =>
      datasetsApi.addColumn(datasetId, {
        id:      crypto.randomUUID(),
        name,
        type,
        formula: type === 'formula' ? formula : undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dataset', datasetId] });
      toast.success(`Column "${name}" added`);
      onClose();
    },
    onError: () => toast.error('Failed to add column'),
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'var(--nd-overlay)' }}
    >
      <motion.div
        className="nd-card w-full max-w-sm p-5"
        initial={{ scale: 0.95 }} animate={{ scale: 1 }}
      >
        <h3 className="font-display font-bold text-base mb-4" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
          Add Column
        </h3>
        <div className="space-y-3">
          <input
            className="nd-input"
            placeholder="Column name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <select
            className="nd-input"
            value={type}
            onChange={(e) => setType(e.target.value as ColumnType)}
          >
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          {type === 'formula' && (
            <input
              className="nd-input font-mono text-xs"
              placeholder="=[ColumnA] + [ColumnB]"
              value={formula}
              onChange={(e) => setFormula(e.target.value)}
            />
          )}
        </div>
        <div className="flex gap-2 mt-5">
          <button onClick={onClose} className="nd-btn-ghost flex-1 justify-center py-2">Cancel</button>
          <button
            onClick={() => addMutation.mutate()}
            disabled={!name || addMutation.isPending}
            className="nd-btn-primary flex-1 justify-center py-2"
          >
            Add Column
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Main SpreadsheetEditor ───────────────────────────────────────────────────
interface SpreadsheetEditorProps {
  datasetId: string;
}

export function SpreadsheetEditor({ datasetId }: SpreadsheetEditorProps) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sorting,        setSorting]        = useState<SortingState>([]);
  const [columnFilters,  setColumnFilters]  = useState<ColumnFiltersState>([]);
  const [globalFilter,   setGlobalFilter]   = useState('');
  const [page,           setPage]           = useState(1);
  const [selectedCell,   setSelectedCell]   = useState<{ row: number; col: string } | null>(null);
  const [selectedRows,   setSelectedRows]   = useState<Set<number>>(new Set());
  const [addColOpen,     setAddColOpen]     = useState(false);

  const PAGE_SIZE = 100;

  const { data: dataset } = useQuery({
    queryKey: ['dataset', datasetId],
    queryFn:  () => datasetsApi.get(datasetId),
  });

  const { data: rowsResponse, isLoading } = useQuery({
    queryKey: ['dataset-rows', datasetId, page, PAGE_SIZE],
    queryFn:  () => datasetsApi.getRows(datasetId, { page, pageSize: PAGE_SIZE }),
    placeholderData: (prev) => prev,
  });

  const rows   = useMemo(() => rowsResponse?.rows ?? [], [rowsResponse]);
  const total  = rowsResponse?.total ?? 0;
  const pages  = Math.ceil(total / PAGE_SIZE);

  // ─── TanStack Table columns ──────────────────────────────────────────────
  const columns: ColumnDef<DatasetRow>[] = useMemo(() => {
    if (!dataset?.columns) return [];
    const Icon = ({ col }: { col: DatasetColumn }) => {
      const Ic = TYPE_ICONS[col.type];
      return <Ic size={11} style={{ color: 'var(--nd-muted)' }} />;
    };

    return [
      // Row number column
      {
        id: '__row__',
        header: () => (
          <input
            type="checkbox"
            className="w-3 h-3"
            onChange={(e) => {
              if (e.target.checked) setSelectedRows(new Set(rows.map((_, i) => i)));
              else setSelectedRows(new Set());
            }}
          />
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2 px-2">
            <input
              type="checkbox"
              className="w-3 h-3"
              checked={selectedRows.has(row.index)}
              onChange={(e) => {
                const next = new Set(selectedRows);
                e.target.checked ? next.add(row.index) : next.delete(row.index);
                setSelectedRows(next);
              }}
            />
            <span className="text-xs" style={{ color: 'var(--nd-muted)', fontFamily: 'var(--font-mono)' }}>
              {(page - 1) * PAGE_SIZE + row.index + 1}
            </span>
          </div>
        ),
        size:    72,
        enableSorting: false,
      },
      // Data columns
      ...dataset.columns.map((col): ColumnDef<DatasetRow> => ({
        id:          col.id,
        accessorFn:  (r) => r.data[col.name],
        header:      () => (
          <div className="flex items-center gap-1.5">
            <Icon col={col} />
            <span>{col.name}</span>
          </div>
        ),
        cell: ({ row }) => (
          <EditableCell
            value={row.original.data[col.name]}
            rowIndex={row.original.rowIndex}
            column={col}
            datasetId={datasetId}
            isSelected={selectedCell?.row === row.original.rowIndex && selectedCell?.col === col.name}
            onSelect={() => setSelectedCell({ row: row.original.rowIndex, col: col.name })}
          />
        ),
        size: col.width ?? 160,
        enableSorting: col.type !== 'formula',
        filterFn: 'includesString',
      })),
    ];
  }, [dataset?.columns, selectedRows, selectedCell, rows, page, datasetId]);

  const table = useReactTable({
    data:                rows,
    columns,
    state:               { sorting, columnFilters, globalFilter },
    onSortingChange:     setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange:  setGlobalFilter,
    getCoreRowModel:     getCoreRowModel(),
    getSortedRowModel:   getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    manualPagination:    true,
  });

  // ─── Mutations ───────────────────────────────────────────────────────────
  const addRowMutation = useMutation({
    mutationFn: () => {
      const empty = Object.fromEntries((dataset?.columns ?? []).map((c) => [c.name, null]));
      return datasetsApi.addRows(datasetId, [empty]);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dataset-rows', datasetId] }),
    onError:   () => toast.error('Failed to add row'),
  });

  const deleteRowsMutation = useMutation({
    mutationFn: () =>
      datasetsApi.deleteRows(datasetId, Array.from(selectedRows).map((i) => (page - 1) * PAGE_SIZE + i)),
    onSuccess: () => {
      setSelectedRows(new Set());
      qc.invalidateQueries({ queryKey: ['dataset-rows', datasetId] });
      toast.success(`${selectedRows.size} row(s) deleted`);
    },
    onError: () => toast.error('Failed to delete rows'),
  });

  // ─── CSV Import ──────────────────────────────────────────────────────────
  const handleCSVImport = (file: File) => {
    Papa.parse<Record<string, string>>(file, {
      header:         true,
      skipEmptyLines: true,
      complete: async (result) => {
        try {
          await datasetsApi.importCSV(datasetId, file);
          await qc.invalidateQueries({ queryKey: ['dataset', datasetId] });
          await qc.invalidateQueries({ queryKey: ['dataset-rows', datasetId] });
          toast.success(`Imported ${result.data.length} rows`);
        } catch {
          toast.error('Import failed');
        }
      },
      error: () => toast.error('Failed to parse CSV'),
    });
  };

  // ─── CSV Export ──────────────────────────────────────────────────────────
  const handleCSVExport = () => {
    const csvData = rows.map((r) => r.data);
    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `${dataset?.name ?? 'dataset'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--nd-bg)' }}>

      {/* ─── Toolbar ────────────────────────────────────────────────────── */}
      <div
        className="flex items-center gap-2 px-4 py-2 flex-none"
        style={{ background: 'var(--nd-panel)', borderBottom: '1px solid var(--nd-border)' }}
      >
        <span className="font-display font-bold text-sm" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
          {dataset?.name ?? '…'}
        </span>
        <span className="nd-badge nd-badge-primary">{total.toLocaleString()} rows</span>

        <div className="flex-1" />

        {/* Global filter */}
        <div className="relative">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2" style={{ color: 'var(--nd-muted)' }} />
          <input
            className="nd-input pl-7 py-1 h-7 text-xs w-48"
            placeholder="Search…"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
          />
        </div>

        {/* Action buttons */}
        <button onClick={() => setAddColOpen(true)} className="nd-btn-ghost text-xs gap-1">
          <Plus size={12} /> Column
        </button>
        <button onClick={() => addRowMutation.mutate()} className="nd-btn-ghost text-xs gap-1">
          <Plus size={12} /> Row
        </button>
        {selectedRows.size > 0 && (
          <button
            onClick={() => deleteRowsMutation.mutate()}
            className="nd-btn-ghost text-xs gap-1"
            style={{ color: 'var(--nd-danger)' }}
          >
            <Trash2 size={12} /> Delete ({selectedRows.size})
          </button>
        )}
        <button onClick={() => fileInputRef.current?.click()} className="nd-btn-ghost text-xs gap-1">
          <Upload size={12} /> Import CSV
        </button>
        <button onClick={handleCSVExport} className="nd-btn-ghost text-xs gap-1">
          <Download size={12} /> Export
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => { if (e.target.files?.[0]) handleCSVImport(e.target.files[0]); }}
        />
      </div>

      {/* ─── Formula bar ────────────────────────────────────────────────── */}
      <div
        className="flex items-center gap-3 px-4 py-1.5 flex-none"
        style={{ background: 'var(--nd-panel-2)', borderBottom: '1px solid var(--nd-border)' }}
      >
        <span
          className="text-xs font-mono px-2 py-0.5 rounded"
          style={{ background: 'var(--nd-border)', color: 'var(--nd-muted)', minWidth: 60 }}
        >
          {selectedCell
            ? `${selectedCell.col}[${selectedCell.row}]`
            : 'A1'}
        </span>
        <div className="w-px h-4" style={{ background: 'var(--nd-border)' }} />
        <span className="text-xs font-mono flex-1" style={{ color: 'var(--nd-text)' }}>
          {selectedCell
            ? String(rows.find((r) => r.rowIndex === selectedCell.row)?.data[selectedCell.col] ?? '')
            : ''}
        </span>
      </div>

      {/* ─── Table ──────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="nd-skeleton h-8 rounded" style={{ width: `${70 + i * 3}%` }} />
            ))}
          </div>
        ) : (
          <table className="border-collapse" style={{ width: '100%', tableLayout: 'fixed' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} style={{ background: 'var(--nd-panel)' }}>
                  {hg.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className="nd-sheet-header px-2 py-2 text-left select-none"
                        style={{
                          width:       header.getSize(),
                          borderRight: '1px solid var(--nd-border)',
                          borderBottom:'2px solid var(--nd-border)',
                          cursor: header.column.getCanSort() ? 'pointer' : 'default',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <div className="flex items-center gap-1">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getCanSort() && (
                            sorted === 'asc'  ? <ChevronUp   size={10} style={{ color: 'var(--nd-primary)' }} /> :
                            sorted === 'desc' ? <ChevronDown size={10} style={{ color: 'var(--nd-primary)' }} /> :
                            <ChevronsUpDown   size={10} style={{ color: 'var(--nd-border)' }} />
                          )}
                        </div>
                      </th>
                    );
                  })}
                  {/* Add column button */}
                  <th
                    className="nd-btn-ghost cursor-pointer text-center"
                    style={{ width: 40, borderBottom: '2px solid var(--nd-border)' }}
                    onClick={() => setAddColOpen(true)}
                  >
                    <Plus size={13} style={{ margin: '0 auto', color: 'var(--nd-muted)' }} />
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row, ri) => (
                <tr
                  key={row.id}
                  style={{ background: selectedRows.has(ri) ? 'var(--nd-primary-dim)' : ri % 2 === 0 ? 'transparent' : 'var(--nd-panel-2)' }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      style={{
                        width:       cell.column.getSize(),
                        height:      32,
                        padding:     0,
                        borderRight: '1px solid var(--nd-border)',
                        borderBottom:'1px solid var(--nd-border)',
                        overflow:    'hidden',
                      }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                  <td style={{ borderBottom: '1px solid var(--nd-border)' }} />
                </tr>
              ))}
              {/* Add row button row */}
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-4 py-2 cursor-pointer text-xs"
                  style={{ color: 'var(--nd-muted)' }}
                  onClick={() => addRowMutation.mutate()}
                >
                  <div className="flex items-center gap-1 hover:text-[var(--nd-primary)] transition-colors">
                    <Plus size={12} /> Add row
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* ─── Pagination ─────────────────────────────────────────────────── */}
      {pages > 1 && (
        <div
          className="flex items-center justify-between px-4 py-2 flex-none text-xs"
          style={{ borderTop: '1px solid var(--nd-border)', background: 'var(--nd-panel)', color: 'var(--nd-muted)' }}
        >
          <span>
            {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()} rows
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="nd-btn-ghost px-2 py-1 disabled:opacity-30"
            >
              ← Prev
            </button>
            <span className="px-2">{page} / {pages}</span>
            <button
              disabled={page === pages}
              onClick={() => setPage((p) => p + 1)}
              className="nd-btn-ghost px-2 py-1 disabled:opacity-30"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Add Column Modal */}
      {addColOpen && (
        <AddColumnModal datasetId={datasetId} onClose={() => setAddColOpen(false)} />
      )}
    </div>
  );
}
