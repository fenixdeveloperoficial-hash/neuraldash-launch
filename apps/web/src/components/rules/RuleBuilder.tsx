'use client';

import { useState } from 'react';
import { Plus, Trash2, Zap, ChevronDown } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

import { rulesApi, datasetsApi } from '@/lib/api';
import type { Rule, RuleCondition, RuleOperator, RuleAction, Widget } from '@neuraldash/types';

const OPERATORS: Array<{ value: RuleOperator; label: string }> = [
  { value: '>',  label: 'greater than' },
  { value: '<',  label: 'less than' },
  { value: '>=', label: 'greater or equal' },
  { value: '<=', label: 'less or equal' },
  { value: '==', label: 'equals' },
  { value: '!=', label: 'not equals' },
];

const ACTIONS: Array<{ value: RuleAction; label: string; color: string }> = [
  { value: 'highlight', label: 'Highlight widget',  color: '#7B3FF2' },
  { value: 'warn',      label: 'Show warning',       color: '#F59E0B' },
  { value: 'badge',     label: 'Show badge',         color: '#00E5FF' },
  { value: 'pulse',     label: 'Pulse animation',    color: '#FF2E88' },
  { value: 'hide',      label: 'Hide widget',        color: '#6B7280' },
];

const AGGREGATIONS = ['last', 'sum', 'avg', 'min', 'max', 'count', 'delta_pct'];

interface RuleBuilderProps {
  widget: Widget;
}

export function RuleBuilder({ widget }: RuleBuilderProps) {
  const qc = useQueryClient();

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['rules', widget.id],
    queryFn:  () => rulesApi.list(widget.id),
  });

  const { data: dataset } = useQuery({
    queryKey: ['dataset', widget.datasetId],
    queryFn:  () => datasetsApi.get(widget.datasetId!),
    enabled:  !!widget.datasetId,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => rulesApi.delete(id),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['rules', widget.id] }); toast.success('Rule deleted'); },
  });

  const [creating, setCreating] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
          Rules run automatically and update widgets in real-time.
        </p>
        <button
          onClick={() => setCreating(true)}
          className="nd-btn-primary text-xs px-2.5 py-1.5"
        >
          <Plus size={12} /> Add Rule
        </button>
      </div>

      {/* Existing rules */}
      {isLoading ? (
        <div className="nd-skeleton h-16 rounded-lg" />
      ) : rules.length === 0 && !creating ? (
        <div
          className="py-8 text-center rounded-xl"
          style={{ background: 'var(--nd-panel-2)', border: '1px dashed var(--nd-border)' }}
        >
          <Zap size={20} className="mx-auto mb-2" style={{ color: 'var(--nd-border)' }} />
          <p className="text-xs" style={{ color: 'var(--nd-muted)' }}>
            No rules yet. Add one to trigger actions automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {rules.map((rule) => (
            <RuleCard key={rule.id} rule={rule} onDelete={() => deleteMutation.mutate(rule.id)} />
          ))}
        </div>
      )}

      {/* Create form */}
      <AnimatePresence>
        {creating && (
          <CreateRuleForm
            widget={widget}
            columns={dataset?.columns ?? []}
            onClose={() => setCreating(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Rule Card ────────────────────────────────────────────────────────────────
function RuleCard({ rule, onDelete }: { rule: Rule; onDelete: () => void }) {
  const action = ACTIONS.find((a) => a.value === rule.action);

  return (
    <div
      className="flex items-start justify-between p-3 rounded-lg"
      style={{
        background:  rule.isTriggered ? 'rgba(245,158,11,0.1)' : 'var(--nd-panel-2)',
        border:      `1px solid ${rule.isTriggered ? 'var(--nd-warning)' : 'var(--nd-border)'}`,
      }}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span
            className="nd-badge text-xs font-bold"
            style={{
              background: (action?.color ?? '#888') + '20',
              color:      action?.color ?? 'var(--nd-muted)',
            }}
          >
            {action?.label ?? rule.action}
          </span>
          {rule.isTriggered && (
            <span className="nd-badge nd-badge-warning text-xs animate-pulse">Active</span>
          )}
          <span
            className="w-1.5 h-1.5 rounded-full flex-none"
            style={{ background: rule.isActive ? 'var(--nd-success)' : 'var(--nd-muted)' }}
          />
        </div>
        <p className="text-xs font-medium truncate" style={{ color: 'var(--nd-text)' }}>
          {rule.name}
        </p>
        {rule.message && (
          <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--nd-muted)' }}>
            &ldquo;{rule.message}&rdquo;
          </p>
        )}
      </div>
      <button
        onClick={onDelete}
        className="nd-btn-ghost p-1 ml-2"
        style={{ color: 'var(--nd-danger)' }}
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

// ─── Create Rule Form ─────────────────────────────────────────────────────────
function CreateRuleForm({
  widget, columns, onClose,
}: {
  widget:  Widget;
  columns: Array<{ name: string }>;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name,        setName]        = useState('New Rule');
  const [action,      setAction]      = useState<RuleAction>('warn');
  const [logic,       setLogic]       = useState<'AND' | 'OR'>('AND');
  const [message,     setMessage]     = useState('');
  const [conditions,  setConditions]  = useState<RuleCondition[]>([{
    field:       columns[0]?.name ?? '',
    operator:    '>',
    value:       0,
    aggregation: 'last',
  }]);

  const createMutation = useMutation({
    mutationFn: () => rulesApi.create({ widgetId: widget.id, name, conditions, logic, action, message: message || undefined, isActive: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rules', widget.id] });
      toast.success('Rule created');
      onClose();
    },
    onError: () => toast.error('Failed to create rule'),
  });

  const updateCond = (i: number, patch: Partial<RuleCondition>) =>
    setConditions((prev) => prev.map((c, idx) => idx === i ? { ...c, ...patch } : c));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      className="p-4 rounded-xl space-y-3"
      style={{ background: 'var(--nd-panel-2)', border: '1px solid var(--nd-border)' }}
    >
      <h4 className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--nd-muted)' }}>
        New Rule
      </h4>

      {/* Name */}
      <input className="nd-input text-xs" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rule name" />

      {/* Conditions */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Conditions</span>
          <div className="flex gap-1">
            {(['AND', 'OR'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLogic(l)}
                className="px-2 py-0.5 rounded text-xs font-bold transition-all"
                style={{
                  background: logic === l ? 'var(--nd-primary)' : 'var(--nd-border)',
                  color:      logic === l ? '#fff' : 'var(--nd-muted)',
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {conditions.map((cond, i) => (
          <div key={i} className="grid grid-cols-2 gap-2">
            <select
              className="nd-input text-xs"
              value={cond.field}
              onChange={(e) => updateCond(i, { field: e.target.value })}
            >
              {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
            <select
              className="nd-input text-xs"
              value={cond.aggregation ?? 'last'}
              onChange={(e) => updateCond(i, { aggregation: e.target.value as RuleCondition['aggregation'] })}
            >
              {AGGREGATIONS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select
              className="nd-input text-xs"
              value={cond.operator}
              onChange={(e) => updateCond(i, { operator: e.target.value as RuleOperator })}
            >
              {OPERATORS.map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
            </select>
            <input
              type="number"
              className="nd-input text-xs"
              value={String(cond.value ?? '')}
              onChange={(e) => updateCond(i, { value: parseFloat(e.target.value) })}
              placeholder="value"
            />
          </div>
        ))}

        <button
          onClick={() => setConditions((p) => [...p, { field: columns[0]?.name ?? '', operator: '>', value: 0, aggregation: 'last' }])}
          className="nd-btn-ghost text-xs gap-1"
        >
          <Plus size={11} /> Add condition
        </button>
      </div>

      {/* Action */}
      <div className="space-y-1.5">
        <span className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Then…</span>
        <select
          className="nd-input text-xs"
          value={action}
          onChange={(e) => setAction(e.target.value as RuleAction)}
        >
          {ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </select>
      </div>

      {/* Message */}
      <input
        className="nd-input text-xs"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Alert message (optional)"
      />

      {/* Buttons */}
      <div className="flex gap-2 pt-1">
        <button onClick={onClose} className="nd-btn-ghost flex-1 text-xs justify-center py-2">Cancel</button>
        <button
          onClick={() => createMutation.mutate()}
          disabled={createMutation.isPending || !name || conditions.length === 0}
          className="nd-btn-primary flex-1 text-xs justify-center py-2"
        >
          {createMutation.isPending ? 'Saving…' : 'Create Rule'}
        </button>
      </div>
    </motion.div>
  );
}
