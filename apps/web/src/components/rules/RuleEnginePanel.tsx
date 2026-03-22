'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, Plus, Trash2, Play, ChevronRight,
  AlertTriangle, CheckCircle2, Circle,
  ToggleLeft, ToggleRight, Info,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { rulesApi, datasetsApi } from '@/lib/api';
import { useDashboardStore }      from '@/stores';
import type {
  Rule, RuleCondition, RuleOperator, RuleAction, Widget,
} from '@neuraldash/types';

// ─── Constants ────────────────────────────────────────────────────────────────
const OPERATORS: Array<{ value: RuleOperator; label: string; symbol: string }> = [
  { value: '>',  label: 'greater than',     symbol: '>' },
  { value: '<',  label: 'less than',        symbol: '<' },
  { value: '>=', label: '≥',                symbol: '≥' },
  { value: '<=', label: '≤',                symbol: '≤' },
  { value: '==', label: 'equals',           symbol: '=' },
  { value: '!=', label: 'not equals',       symbol: '≠' },
];

const AGGREGATIONS = [
  { value: 'last',      label: 'Latest value' },
  { value: 'sum',       label: 'Sum'          },
  { value: 'avg',       label: 'Average'      },
  { value: 'min',       label: 'Minimum'      },
  { value: 'max',       label: 'Maximum'      },
  { value: 'count',     label: 'Row count'    },
  { value: 'delta_pct', label: '% Change'     },
];

const ACTIONS: Array<{ value: RuleAction; label: string; icon: string; color: string }> = [
  { value: 'highlight', label: 'Highlight',  icon: '◆', color: '#7B3FF2' },
  { value: 'warn',      label: 'Warning',    icon: '⚠', color: '#F59E0B' },
  { value: 'badge',     label: 'Show badge', icon: '●', color: '#00E5FF' },
  { value: 'pulse',     label: 'Pulse',      icon: '◉', color: '#FF2E88' },
  { value: 'hide',      label: 'Hide',       icon: '◌', color: '#6B7280' },
];

// ─── Rule status badge ────────────────────────────────────────────────────────
function RuleStatus({ rule }: { rule: Rule }) {
  if (!rule.isActive) {
    return (
      <div className="flex items-center gap-1 text-xs" style={{ color: 'var(--nd-muted)' }}>
        <Circle size={9} /> Disabled
      </div>
    );
  }
  if (rule.isTriggered) {
    return (
      <div className="flex items-center gap-1 text-xs animate-pulse" style={{ color: 'var(--nd-warning)' }}>
        <AlertTriangle size={10} /> Active
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1 text-xs" style={{ color: 'var(--nd-success)' }}>
      <CheckCircle2 size={9} /> Watching
    </div>
  );
}

// ─── Rule description (human-readable summary) ───────────────────────────────
function RuleDescription({ rule }: { rule: Rule }) {
  const cond  = rule.conditions[0];
  const extra = rule.conditions.length > 1 ? ` (+${rule.conditions.length - 1} more)` : '';
  const action = ACTIONS.find((a) => a.value === rule.action);

  if (!cond) return null;
  return (
    <p className="text-xs mt-1 truncate" style={{ color: 'var(--nd-muted)' }}>
      IF <strong style={{ color: 'var(--nd-text)' }}>{cond.field}</strong>
      {' '}<strong>{OPERATORS.find((o) => o.value === cond.operator)?.symbol ?? cond.operator}</strong>{' '}
      <strong style={{ color: 'var(--nd-text)' }}>{String(cond.value)}</strong>
      {extra} → {' '}
      <span style={{ color: action?.color ?? 'var(--nd-primary)' }}>{action?.label ?? rule.action}</span>
    </p>
  );
}

// ─── Condition row ────────────────────────────────────────────────────────────
function ConditionRow({
  condition, columns, onChange, onDelete, index, showLogic, logic, onLogicChange,
}: {
  condition:     RuleCondition;
  columns:       Array<{ name: string }>;
  onChange:      (patch: Partial<RuleCondition>) => void;
  onDelete:      () => void;
  index:         number;
  showLogic:     boolean;
  logic:         'AND' | 'OR';
  onLogicChange: (v: 'AND' | 'OR') => void;
}) {
  return (
    <div>
      {showLogic && index > 0 && (
        <div className="flex items-center gap-2 my-2">
          <div className="flex-1 h-px" style={{ background: 'var(--nd-border)' }} />
          <button
            onClick={() => onLogicChange(logic === 'AND' ? 'OR' : 'AND')}
            className="px-2.5 py-0.5 rounded-full text-xs font-bold transition-all"
            style={{
              background: 'var(--nd-primary-dim)',
              color:      'var(--nd-primary)',
              border:     '1px solid var(--nd-primary)',
            }}
          >
            {logic}
          </button>
          <div className="flex-1 h-px" style={{ background: 'var(--nd-border)' }} />
        </div>
      )}

      <div
        className="relative p-3 rounded-xl space-y-2"
        style={{ background: 'var(--nd-panel)', border: '1px solid var(--nd-border)' }}
      >
        {/* Delete button */}
        <button
          onClick={onDelete}
          className="absolute top-2 right-2 nd-btn-ghost p-1"
          style={{ color: 'var(--nd-danger)' }}
        >
          <Trash2 size={12} />
        </button>

        <div className="grid grid-cols-2 gap-2 pr-7">
          {/* Field */}
          <div>
            <label className="text-xs mb-1 block" style={{ color: 'var(--nd-muted)' }}>Field</label>
            <select
              className="nd-input text-xs"
              value={condition.field}
              onChange={(e) => onChange({ field: e.target.value })}
            >
              <option value="">— Select field —</option>
              {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>

          {/* Aggregation */}
          <div>
            <label className="text-xs mb-1 block" style={{ color: 'var(--nd-muted)' }}>Aggregate</label>
            <select
              className="nd-input text-xs"
              value={condition.aggregation ?? 'last'}
              onChange={(e) => onChange({ aggregation: e.target.value as RuleCondition['aggregation'] })}
            >
              {AGGREGATIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </div>

          {/* Operator */}
          <div>
            <label className="text-xs mb-1 block" style={{ color: 'var(--nd-muted)' }}>Operator</label>
            <select
              className="nd-input text-xs"
              value={condition.operator}
              onChange={(e) => onChange({ operator: e.target.value as RuleOperator })}
            >
              {OPERATORS.map((op) => (
                <option key={op.value} value={op.value}>{op.symbol} {op.label}</option>
              ))}
            </select>
          </div>

          {/* Value */}
          <div>
            <label className="text-xs mb-1 block" style={{ color: 'var(--nd-muted)' }}>Value</label>
            <input
              type="number"
              className="nd-input text-xs font-mono"
              placeholder="0"
              value={condition.value == null ? '' : String(condition.value)}
              onChange={(e) => onChange({ value: e.target.value === '' ? null : parseFloat(e.target.value) })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Rule card ────────────────────────────────────────────────────────────────
function RuleCard({
  rule, onDelete, onToggle,
}: {
  rule:     Rule;
  onDelete: () => void;
  onToggle: () => void;
}) {
  const action = ACTIONS.find((a) => a.value === rule.action);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="p-3 rounded-xl transition-all"
      style={{
        background: rule.isTriggered
          ? 'rgba(245,158,11,0.06)'
          : rule.isActive ? 'var(--nd-panel)' : 'var(--nd-panel-2)',
        border: `1px solid ${rule.isTriggered ? 'rgba(245,158,11,0.3)' : 'var(--nd-border)'}`,
        opacity: rule.isActive ? 1 : 0.6,
      }}
    >
      <div className="flex items-start gap-2">
        {/* Action color dot */}
        <div
          className="w-6 h-6 rounded-lg flex items-center justify-center flex-none mt-0.5 text-xs"
          style={{ background: (action?.color ?? 'var(--nd-primary)') + '20' }}
        >
          {action?.icon ?? '⚡'}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold truncate" style={{ color: 'var(--nd-text)' }}>
              {rule.name}
            </p>
            <RuleStatus rule={rule} />
          </div>
          <RuleDescription rule={rule} />
          {rule.message && (
            <p className="text-xs mt-1.5 px-2 py-1 rounded-lg italic truncate"
               style={{ background: 'var(--nd-panel-2)', color: 'var(--nd-muted)' }}>
              &ldquo;{rule.message}&rdquo;
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-none ml-1">
          <button
            onClick={onToggle}
            className="nd-btn-ghost p-1.5"
            title={rule.isActive ? 'Disable' : 'Enable'}
            style={{ color: rule.isActive ? 'var(--nd-success)' : 'var(--nd-muted)' }}
          >
            {rule.isActive ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
          </button>
          <button
            onClick={onDelete}
            className="nd-btn-ghost p-1.5"
            style={{ color: 'var(--nd-danger)' }}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Main RuleEngine panel ────────────────────────────────────────────────────
interface RuleEnginePanelProps {
  widget: Widget;
}

export function RuleEnginePanel({ widget }: RuleEnginePanelProps) {
  const qc = useQueryClient();
  const { updateWidget } = useDashboardStore();

  const { data: rules = [], isLoading: rulesLoading } = useQuery({
    queryKey: ['rules', widget.id],
    queryFn:  () => rulesApi.list(widget.id),
  });

  const { data: dataset } = useQuery({
    queryKey: ['dataset', widget.datasetId],
    queryFn:  () => datasetsApi.get(widget.datasetId!),
    enabled:  !!widget.datasetId,
  });

  const columns = dataset?.columns ?? [];

  // Form state
  const [creating,  setCreating]  = useState(false);
  const [name,      setName]      = useState('New Rule');
  const [action,    setAction]    = useState<RuleAction>('warn');
  const [message,   setMessage]   = useState('');
  const [logic,     setLogic]     = useState<'AND' | 'OR'>('AND');
  const [conditions, setConditions] = useState<RuleCondition[]>([{
    field:       columns[0]?.name ?? '',
    operator:    '>',
    value:       0,
    aggregation: 'last',
  }]);

  const resetForm = useCallback(() => {
    setName('New Rule');
    setAction('warn');
    setMessage('');
    setLogic('AND');
    setConditions([{ field: columns[0]?.name ?? '', operator: '>', value: 0, aggregation: 'last' }]);
    setCreating(false);
  }, [columns]);

  const createMutation = useMutation({
    mutationFn: () => rulesApi.create({
      widgetId: widget.id, name, conditions, logic, action,
      message: message || undefined, isActive: true,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rules', widget.id] });
      toast.success('Rule created');
      resetForm();
    },
    onError: () => toast.error('Failed to create rule'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => rulesApi.delete(id),
    onSuccess:  () => {
      qc.invalidateQueries({ queryKey: ['rules', widget.id] });
      toast.success('Rule deleted');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      rulesApi.update(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rules', widget.id] }),
  });

  const evaluateMutation = useMutation({
    mutationFn: () => rulesApi.evaluate(widget.id),
    onSuccess: (triggered) => {
      qc.invalidateQueries({ queryKey: ['rules', widget.id] });

      // Merge isTriggered flags back into the widget's rules in the store
      // so WidgetRenderer can show the alert indicator immediately
      const triggeredIds = new Set(triggered.map((r) => r.id));
      const currentRules = (widget.rules ?? []).map((r) => ({
        ...r,
        isTriggered: triggeredIds.has(r.id),
      }));
      // Also include any newly-triggered rules not in the current widget.rules list
      const allRules = [
        ...currentRules,
        ...triggered.filter((r) => !currentRules.some((cr) => cr.id === r.id)),
      ];
      updateWidget(widget.id, { rules: allRules });

      toast(
        triggered.length > 0
          ? `${triggered.length} rule(s) triggered!`
          : 'All rules evaluated — none triggered',
        { icon: triggered.length > 0 ? '⚡' : '✓', duration: 3500 }
      );
    },
    onError: () => toast.error('Evaluation failed'),
  });

  const updateCondition = (i: number, patch: Partial<RuleCondition>) =>
    setConditions((prev) => prev.map((c, idx) => idx === i ? { ...c, ...patch } : c));

  const addCondition = () =>
    setConditions((prev) => [...prev, { field: columns[0]?.name ?? '', operator: '>', value: 0, aggregation: 'last' }]);

  const removeCondition = (i: number) =>
    setConditions((prev) => prev.filter((_, idx) => idx !== i));

  if (!widget.datasetId) {
    return (
      <div
        className="flex flex-col items-center justify-center py-10 px-4 text-center rounded-xl"
        style={{ background: 'var(--nd-panel-2)', border: '1px dashed var(--nd-border)' }}
      >
        <Info size={20} className="mb-2" style={{ color: 'var(--nd-muted)' }} />
        <p className="text-xs font-semibold" style={{ color: 'var(--nd-text)' }}>No dataset connected</p>
        <p className="text-xs mt-1" style={{ color: 'var(--nd-muted)' }}>
          Connect a dataset in the Data tab to create rules.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap size={13} style={{ color: 'var(--nd-primary)' }} />
          <span className="text-xs font-semibold" style={{ color: 'var(--nd-text)' }}>
            {rules.length} rule{rules.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => evaluateMutation.mutate()}
            disabled={evaluateMutation.isPending || rules.length === 0}
            className="nd-btn-ghost text-xs gap-1"
            title="Evaluate all rules now"
          >
            <Play size={11} />
            {evaluateMutation.isPending ? 'Running…' : 'Evaluate'}
          </button>
          <button onClick={() => setCreating(true)} className="nd-btn-primary text-xs px-2.5 py-1.5">
            <Plus size={12} /> Rule
          </button>
        </div>
      </div>

      {/* Existing rules */}
      {rulesLoading ? (
        <div className="nd-skeleton h-16 rounded-xl" />
      ) : (
        <AnimatePresence>
          {rules.map((rule) => (
            <RuleCard
              key={rule.id}
              rule={rule}
              onDelete={() => deleteMutation.mutate(rule.id)}
              onToggle={() => toggleMutation.mutate({ id: rule.id, isActive: !rule.isActive })}
            />
          ))}
        </AnimatePresence>
      )}

      {rules.length === 0 && !creating && (
        <div
          className="py-8 text-center rounded-xl"
          style={{ background: 'var(--nd-panel-2)', border: '1px dashed var(--nd-border)' }}
        >
          <Zap size={20} className="mx-auto mb-2" style={{ color: 'var(--nd-border)' }} />
          <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
            No rules yet. Click <strong>+ Rule</strong> to create one.
          </p>
        </div>
      )}

      {/* Create form */}
      <AnimatePresence>
        {creating && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-4 rounded-xl space-y-3"
            style={{ background: 'var(--nd-panel-2)', border: '1px solid var(--nd-primary)', boxShadow: '0 0 20px var(--nd-primary-dim)' }}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--nd-primary)' }}>
                New Rule
              </h4>
              <button onClick={resetForm} className="nd-btn-ghost p-1"><X size={13} /></button>
            </div>

            {/* Rule name */}
            <input
              className="nd-input text-xs"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rule name…"
              autoFocus
            />

            {/* Conditions */}
            <div className="space-y-1">
              <p className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>When…</p>
              {conditions.map((cond, i) => (
                <ConditionRow
                  key={i}
                  index={i}
                  condition={cond}
                  columns={columns}
                  logic={logic}
                  showLogic={conditions.length > 1}
                  onChange={(p) => updateCondition(i, p)}
                  onDelete={() => removeCondition(i)}
                  onLogicChange={setLogic}
                />
              ))}
              <button onClick={addCondition} className="nd-btn-ghost text-xs gap-1 mt-1">
                <Plus size={10} /> Add condition
              </button>
            </div>

            {/* Action */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Then…</p>
              <div className="grid grid-cols-5 gap-1.5">
                {ACTIONS.map((a) => (
                  <button
                    key={a.value}
                    onClick={() => setAction(a.value)}
                    className="flex flex-col items-center gap-1 p-2 rounded-lg text-xs transition-all"
                    style={{
                      background: action === a.value ? a.color + '20' : 'var(--nd-panel)',
                      border:     `1px solid ${action === a.value ? a.color : 'var(--nd-border)'}`,
                      color:      action === a.value ? a.color : 'var(--nd-muted)',
                    }}
                  >
                    <span>{a.icon}</span>
                    <span className="leading-tight">{a.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Message */}
            <input
              className="nd-input text-xs"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Alert message (optional)"
            />

            {/* Buttons */}
            <div className="flex gap-2">
              <button onClick={resetForm} className="nd-btn-ghost flex-1 text-xs justify-center py-2">Cancel</button>
              <button
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending || !name || conditions.every((c) => !c.field)}
                className="nd-btn-primary flex-1 text-xs justify-center py-2"
              >
                {createMutation.isPending ? 'Creating…' : 'Create Rule'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
