'use client';

import { useState } from 'react';
import { X, Database, Palette, Zap, Download } from 'lucide-react';
import { useUIStore, useDashboardStore } from '@/stores';
import { useQuery }                      from '@tanstack/react-query';
import { datasetsApi, widgetsApi }       from '@/lib/api';
import { useMutation, useQueryClient }   from '@tanstack/react-query';
import { WidgetStylePanel }              from '@/components/widgets/WidgetStylePanel';
import { RuleEnginePanel }               from '@/components/rules/RuleEnginePanel';
import { AdvancedExportPanel }           from '@/components/export/AdvancedExportPanel';
import type { Widget, FieldMapping }     from '@neuraldash/types';
import toast from 'react-hot-toast';

type Tab = 'data' | 'style' | 'rules' | 'export';

interface RightPanelProps {
  canvasRef?: React.RefObject<HTMLDivElement>;
}

export function RightPanel({ canvasRef }: RightPanelProps) {
  const { selectedWidgetId, closeRightPanel } = useUIStore();
  const { widgets, updateWidget }             = useDashboardStore();
  const [activeTab, setActiveTab]             = useState<Tab>('data');
  const qc = useQueryClient();

  const widget = widgets.find((w) => w.id === selectedWidgetId);

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Widget>) => widgetsApi.update(widget!.id, patch),
    onSuccess:  (updated) => {
      updateWidget(updated.id, updated);
      qc.invalidateQueries({ queryKey: ['widgets', updated.dashboardId] });
    },
    onError: () => toast.error('Failed to update widget'),
  });

  if (!widget) return null;

  const TABS = [
    { id: 'data'   as Tab, icon: Database, label: 'Data'   },
    { id: 'style'  as Tab, icon: Palette,  label: 'Style'  },
    { id: 'rules'  as Tab, icon: Zap,      label: 'Rules'  },
    { id: 'export' as Tab, icon: Download, label: 'Export' },
  ];

  return (
    <div className="flex flex-col h-full" style={{ width: 320 }}>
      <div className="flex items-center justify-between px-4 py-3 flex-none"
        style={{ borderBottom: '1px solid var(--nd-border)' }}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--nd-muted)' }}>Properties</p>
          <p className="text-sm font-semibold mt-0.5 truncate" style={{ color: 'var(--nd-text)', maxWidth: 220 }}>{widget.title}</p>
        </div>
        <button onClick={closeRightPanel} className="nd-btn-ghost p-1.5"><X size={15} /></button>
      </div>

      <div className="flex items-center px-2 py-2 gap-0.5 flex-none"
        style={{ borderBottom: '1px solid var(--nd-border)' }}>
        {TABS.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition-all flex-1 justify-center"
            style={{
              background: activeTab === tab.id ? 'var(--nd-primary-dim)' : 'transparent',
              color:      activeTab === tab.id ? 'var(--nd-primary)' : 'var(--nd-muted)',
            }}>
            <tab.icon size={12} />{tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {activeTab === 'data'   && <div className="p-4"><DataTab   widget={widget} onUpdate={(p) => updateMutation.mutate(p)} /></div>}
        {activeTab === 'style'  && <div className="p-4"><WidgetStylePanel widget={widget} onUpdate={(p) => updateMutation.mutate(p)} /></div>}
        {activeTab === 'rules'  && <div className="p-4"><RuleEnginePanel  widget={widget} /></div>}
        {activeTab === 'export' && <AdvancedExportPanel canvasRef={canvasRef} onClose={closeRightPanel} />}
      </div>
    </div>
  );
}

function DataTab({ widget, onUpdate }: { widget: Widget; onUpdate: (p: Partial<Widget>) => void }) {
  const { data: datasets = [] } = useQuery({ queryKey: ['datasets'], queryFn: () => datasetsApi.list() });
  const { data: dataset }       = useQuery({
    queryKey: ['dataset', widget.datasetId],
    queryFn:  () => datasetsApi.get(widget.datasetId!),
    enabled:  !!widget.datasetId,
  });

  const updateFieldMap = (patch: Partial<FieldMapping>) =>
    onUpdate({ fieldMapping: { ...widget.fieldMapping, ...patch } });

  return (
    <div className="space-y-3">
      <Field label="Widget title">
        <input className="nd-input" value={widget.title} onChange={(e) => onUpdate({ title: e.target.value })} />
      </Field>
      <Field label="Dataset">
        <select className="nd-input" value={widget.datasetId ?? ''}
          onChange={(e) => onUpdate({ datasetId: e.target.value || undefined, fieldMapping: {} })}>
          <option value="">— None —</option>
          {datasets.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.rowCount} rows)</option>)}
        </select>
      </Field>
      {dataset && (
        <>
          <p className="text-xs font-semibold uppercase tracking-widest pt-1" style={{ color: 'var(--nd-muted)' }}>Field mapping</p>
          {(['xAxis','yAxis','series','valueField','labelField'] as const).map((key) => {
            const labels: Record<string,string> = { xAxis:'X Axis', yAxis:'Y Axis / Value', series:'Group By', valueField:'Value Field', labelField:'Label Field' };
            return (
              <Field key={key} label={labels[key]}>
                <select className="nd-input" value={widget.fieldMapping[key] ?? ''}
                  onChange={(e) => updateFieldMap({ [key]: e.target.value || undefined })}>
                  <option value="">— None —</option>
                  {dataset.columns.map((col) => <option key={col.id} value={col.name}>{col.name} ({col.type})</option>)}
                </select>
              </Field>
            );
          })}
        </>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>{label}</label>
      {children}
    </div>
  );
}
