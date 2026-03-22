import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { dashboardsApi, datasetsApi, rulesApi, widgetsApi } from '@/lib/api';
import type { Dashboard, Dataset, Rule, Widget } from '@neuraldash/types';

// ─── useDashboards ────────────────────────────────────────────────────────────
export function useDashboards() {
  return useQuery({
    queryKey: ['dashboards'],
    queryFn:  dashboardsApi.list,
    staleTime: 1000 * 60,
  });
}

export function useDashboard(id: string | undefined) {
  return useQuery({
    queryKey: ['dashboard', id],
    queryFn:  () => dashboardsApi.get(id!),
    enabled:  !!id,
    staleTime: 1000 * 30,
  });
}

export function useCreateDashboard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, description }: { name: string; description?: string }) =>
      dashboardsApi.create(name, description),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success('Dashboard created');
    },
    onError: () => toast.error('Failed to create dashboard'),
  });
}

export function useDeleteDashboard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => dashboardsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success('Dashboard deleted');
    },
    onError: () => toast.error('Failed to delete dashboard'),
  });
}

export function useDuplicateDashboard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => dashboardsApi.duplicate(id),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['dashboards'] });
      toast.success(`"${d.name}" duplicated`);
    },
    onError: () => toast.error('Failed to duplicate'),
  });
}

// ─── useDatasets ──────────────────────────────────────────────────────────────
export function useDatasets() {
  return useQuery({
    queryKey: ['datasets'],
    queryFn:  datasetsApi.list,
    staleTime: 1000 * 60,
  });
}

export function useDataset(id: string | undefined) {
  return useQuery({
    queryKey: ['dataset', id],
    queryFn:  () => datasetsApi.get(id!),
    enabled:  !!id,
    staleTime: 1000 * 30,
  });
}

export function useDatasetRows(
  id: string | undefined,
  page = 1,
  pageSize = 100,
  filter = ''
) {
  return useQuery({
    queryKey: ['dataset-rows', id, page, pageSize, filter],
    queryFn:  () => datasetsApi.getRows(id!, { page, pageSize, filter }),
    enabled:  !!id,
    staleTime: 1000 * 15,
    placeholderData: (prev) => prev,
  });
}

export function useCreateDataset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name }: { name: string }) =>
      datasetsApi.create(name, []),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['datasets'] });
      toast.success('Dataset created');
    },
    onError: () => toast.error('Failed to create dataset'),
  });
}

// ─── useWidgets ───────────────────────────────────────────────────────────────
export function useWidgets(dashboardId: string | undefined) {
  return useQuery({
    queryKey: ['widgets', dashboardId],
    queryFn:  () => widgetsApi.list(dashboardId!),
    enabled:  !!dashboardId,
    staleTime: 1000 * 30,
  });
}

export function useCreateWidget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (w: Partial<Widget>) => widgetsApi.create(w),
    onSuccess: (widget) => {
      qc.invalidateQueries({ queryKey: ['widgets', widget.dashboardId] });
    },
    onError: () => toast.error('Failed to create widget'),
  });
}

export function useUpdateWidget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Widget> }) =>
      widgetsApi.update(id, patch),
    onSuccess: (widget) => {
      qc.invalidateQueries({ queryKey: ['widgets', widget.dashboardId] });
    },
  });
}

export function useDeleteWidget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dashboardId }: { id: string; dashboardId: string }) =>
      widgetsApi.delete(id).then(() => dashboardId),
    onSuccess: (dashboardId) => {
      qc.invalidateQueries({ queryKey: ['widgets', dashboardId] });
      toast.success('Widget deleted');
    },
    onError: () => toast.error('Failed to delete widget'),
  });
}

// ─── useRules ─────────────────────────────────────────────────────────────────
export function useRules(widgetId: string | undefined) {
  return useQuery({
    queryKey: ['rules', widgetId],
    queryFn:  () => rulesApi.list(widgetId!),
    enabled:  !!widgetId,
  });
}

export function useCreateRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rule: Partial<Rule>) => rulesApi.create(rule),
    onSuccess: (rule) => {
      qc.invalidateQueries({ queryKey: ['rules', rule.widgetId] });
      toast.success('Rule created');
    },
    onError: () => toast.error('Failed to create rule'),
  });
}

export function useDeleteRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, widgetId }: { id: string; widgetId: string }) =>
      rulesApi.delete(id).then(() => widgetId),
    onSuccess: (widgetId) => {
      qc.invalidateQueries({ queryKey: ['rules', widgetId] });
      toast.success('Rule deleted');
    },
  });
}

export function useEvaluateRules() {
  return useMutation({
    mutationFn: (dashboardId: string) => rulesApi.evaluate(dashboardId),
  });
}
