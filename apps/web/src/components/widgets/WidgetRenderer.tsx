'use client';

import { memo, useCallback } from 'react';
import { GripHorizontal, AlertTriangle } from 'lucide-react';
import type { Widget } from '@neuraldash/types';
import { BarChartWidget }    from './BarChartWidget';
import { LineChartWidget }   from './LineChartWidget';
import { AreaChartWidget }   from './AreaChartWidget';
import { PieChartWidget }    from './PieChartWidget';
import { DonutChartWidget }  from './DonutChartWidget';
import { RadarChartWidget }  from './RadarChartWidget';
import { MetricCardWidget }  from './MetricCardWidget';
import { DataTableWidget }   from './DataTableWidget';
import { GaugeWidget }       from './GaugeWidget';
import { ProgressBarWidget } from './ProgressBarWidget';
import { HeatmapWidget }     from './HeatmapWidget';
import { FunnelWidget }      from './FunnelWidget';

interface WidgetRendererProps {
  widget: Widget;
  isPreview?: boolean;
}

function WidgetHeader({ title, isTriggered }: { title: string; isTriggered?: boolean }) {
  return (
    <div
      className="nd-widget-drag-handle flex items-center gap-2 px-3 py-2 cursor-grab active:cursor-grabbing select-none"
      style={{ borderBottom: '1px solid var(--nd-border)' }}
    >
      <GripHorizontal size={13} style={{ color: 'var(--nd-border)' }} className="flex-none" />
      <span
        className="flex-1 text-xs font-semibold truncate"
        style={{ color: 'var(--nd-muted)', fontFamily: 'var(--font-display)' }}
      >
        {title}
      </span>
      {isTriggered && (
        <span title="Rule triggered" className="flex-none">
          <AlertTriangle size={13} style={{ color: 'var(--nd-warning)' }} />
        </span>
      )}
    </div>
  );
}

function WidgetBody({ widget }: { widget: Widget }) {
  switch (widget.type) {
    case 'bar_chart':    return <BarChartWidget    widget={widget} />;
    case 'line_chart':   return <LineChartWidget   widget={widget} />;
    case 'area_chart':   return <AreaChartWidget   widget={widget} />;
    case 'pie_chart':    return <PieChartWidget    widget={widget} />;
    case 'donut_chart':  return <DonutChartWidget  widget={widget} />;
    case 'radar_chart':  return <RadarChartWidget  widget={widget} />;
    case 'metric_card':  return <MetricCardWidget  widget={widget} />;
    case 'data_table':   return <DataTableWidget   widget={widget} />;
    case 'gauge':        return <GaugeWidget       widget={widget} />;
    case 'progress_bar': return <ProgressBarWidget widget={widget} />;
    case 'heatmap':      return <HeatmapWidget     widget={widget} />;
    case 'funnel':       return <FunnelWidget      widget={widget} />;
    default:
      return (
        <div className="flex h-full items-center justify-center text-xs" style={{ color: 'var(--nd-muted)' }}>
          Unknown widget type: {widget.type}
        </div>
      );
  }
}

export const WidgetRenderer = memo(function WidgetRenderer({ widget, isPreview }: WidgetRendererProps) {
  const isTriggered = (widget.rules ?? []).some((r) => r.isTriggered);

  return (
    <div className="flex flex-col h-full">
      {!isPreview && <WidgetHeader title={widget.title} isTriggered={isTriggered} />}
      <div className="flex-1 min-h-0 overflow-hidden">
        <WidgetBody widget={widget} />
      </div>
    </div>
  );
});
