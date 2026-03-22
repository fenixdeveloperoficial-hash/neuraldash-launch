'use client';

import { motion } from 'framer-motion';
import { X, BarChart2, LineChart, PieChart, Donut, Radar, Table2,
         TrendingUp, Activity, Gauge, LayoutGrid, ArrowRight, Hash } from 'lucide-react';
import { useDashboardStore, useUIStore } from '@/stores';
import { widgetsApi } from '@/lib/api';
import type { WidgetType, Widget } from '@neuraldash/types';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';

const WIDGET_CATALOG: Array<{
  type: WidgetType;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
  defaultSize: { w: number; h: number };
}> = [
  { type: 'bar_chart',    label: 'Bar Chart',    description: 'Compare values across categories',   icon: BarChart2,   color: '#7B3FF2', defaultSize: { w: 8, h: 6 } },
  { type: 'line_chart',   label: 'Line Chart',   description: 'Show trends over time',              icon: LineChart,   color: '#00E5FF', defaultSize: { w: 8, h: 6 } },
  { type: 'area_chart',   label: 'Area Chart',   description: 'Visualize cumulative values',        icon: Activity,    color: '#10B981', defaultSize: { w: 8, h: 6 } },
  { type: 'pie_chart',    label: 'Pie Chart',    description: 'Show proportions of a whole',        icon: PieChart,    color: '#F59E0B', defaultSize: { w: 6, h: 7 } },
  { type: 'donut_chart',  label: 'Donut Chart',  description: 'Pie chart with center metric',       icon: PieChart,    color: '#FF2E88', defaultSize: { w: 6, h: 7 } },
  { type: 'radar_chart',  label: 'Radar Chart',  description: 'Compare multiple dimensions',        icon: Radar,       color: '#8B5CF6', defaultSize: { w: 7, h: 7 } },
  { type: 'metric_card',  label: 'Metric Card',  description: 'Single KPI with trend indicator',   icon: Hash,        color: '#7B3FF2', defaultSize: { w: 4, h: 3 } },
  { type: 'progress_bar', label: 'Progress Bar', description: 'Track completion towards a goal',   icon: TrendingUp,  color: '#10B981', defaultSize: { w: 6, h: 2 } },
  { type: 'gauge',        label: 'Gauge',        description: 'Dial-style metric visualization',   icon: Gauge,       color: '#F59E0B', defaultSize: { w: 5, h: 6 } },
  { type: 'data_table',   label: 'Data Table',   description: 'Spreadsheet view of your dataset',  icon: Table2,      color: '#6B7280', defaultSize: { w: 12, h: 8 } },
  { type: 'heatmap',      label: 'Heatmap',      description: 'Visualize intensity across a grid', icon: LayoutGrid,  color: '#EF4444', defaultSize: { w: 10, h: 7 } },
  { type: 'funnel',       label: 'Funnel',       description: 'Show conversion stages',            icon: ArrowRight,  color: '#06B6D4', defaultSize: { w: 7, h: 8 } },
];

interface WidgetPickerProps {
  onClose: () => void;
}

export function WidgetPicker({ onClose }: WidgetPickerProps) {
  const { activeDashboard, addWidget, widgets } = useDashboardStore();
  const { selectWidget } = useUIStore();

  const createMutation = useMutation({
    mutationFn: async (type: WidgetType) => {
      if (!activeDashboard) throw new Error('No active dashboard');
      const catalog = WIDGET_CATALOG.find((c) => c.type === type)!;
      // Find a free position (simple: use max y + 1)
      const maxY = widgets.reduce((acc, w) => Math.max(acc, w.position.y + w.position.h), 0);
      const newWidget = await widgetsApi.create({
        dashboardId: activeDashboard.id,
        type,
        title: catalog.label,
        position: { x: 0, y: maxY, w: catalog.defaultSize.w, h: catalog.defaultSize.h, layer: 0 },
        config: {},
        style: {},
        fieldMapping: {},
      });
      return newWidget;
    },
    onSuccess: (widget) => {
      addWidget(widget);
      selectWidget(widget.id);
      onClose();
      toast.success(`${widget.title} added`);
    },
    onError: () => toast.error('Failed to add widget'),
  });

  return (
    <motion.div
      className="absolute inset-0 z-50 flex items-center justify-center"
      style={{ background: 'var(--nd-overlay)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className="nd-card w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
        initial={{ scale: 0.95, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: '1px solid var(--nd-border)' }}
        >
          <div>
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
              Add Widget
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--nd-muted)' }}>
              Choose a widget type to add to your dashboard
            </p>
          </div>
          <button onClick={onClose} className="nd-btn-ghost p-1.5">
            <X size={16} />
          </button>
        </div>

        {/* Widget grid */}
        <div className="overflow-y-auto p-5">
          <div className="grid grid-cols-3 gap-3">
            {WIDGET_CATALOG.map((item, i) => (
              <motion.button
                key={item.type}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                onClick={() => createMutation.mutate(item.type)}
                disabled={createMutation.isPending}
                className="group p-4 rounded-xl text-left transition-all duration-200 hover:scale-[1.02]"
                style={{
                  background: 'var(--nd-panel-2)',
                  border: '1px solid var(--nd-border)',
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = item.color;
                  (e.currentTarget as HTMLElement).style.boxShadow = `0 0 16px ${item.color}25`;
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--nd-border)';
                  (e.currentTarget as HTMLElement).style.boxShadow = 'none';
                }}
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center mb-3"
                  style={{ background: `${item.color}20` }}
                >
                  <item.icon size={18} style={{ color: item.color }} />
                </div>
                <p className="text-sm font-semibold mb-0.5" style={{ color: 'var(--nd-text)' }}>
                  {item.label}
                </p>
                <p className="text-xs leading-snug" style={{ color: 'var(--nd-muted)' }}>
                  {item.description}
                </p>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
