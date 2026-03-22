/**
 * usePlan
 *
 * Single hook that exposes everything the frontend needs to gate features:
 *   const { plan, limits, usage, isAtLimit, canFeature, isPro } = usePlan();
 *
 * Refreshes every 60 s so limit banners update after the user creates items
 * in another tab.  Stale-while-revalidate keeps it snappy.
 */
'use client';

import { useQuery }  from '@tanstack/react-query';
import { usersApi }  from '@/lib/api';
import { PLAN_LIMITS, type PlanName, type PlanLimits } from '@neuraldash/types';

// ─── Feature keys (mirrors the PlanLimits fields) ────────────────────────────
export type FeatureKey = keyof Omit<PlanLimits, 'maxDashboards' | 'maxDatasets' | 'exportFormats'>;

const FREE_FALLBACK: { plan: PlanName; limits: PlanLimits; usage: { dashboards: number; datasets: number } } = {
  plan:   'free',
  limits: PLAN_LIMITS.free,
  usage:  { dashboards: 0, datasets: 0 },
};

export function usePlan() {
  const { data = FREE_FALLBACK, isLoading } = useQuery({
    queryKey:  ['user-usage'],
    queryFn:   usersApi.usage,
    staleTime: 1000 * 60,       // 60 s
    refetchInterval: 1000 * 60, // background refresh
  });

  const { plan, limits, usage } = data;

  /** True when the user has reached their dashboard limit */
  const dashboardsAtLimit =
    limits.maxDashboards !== null && usage.dashboards >= limits.maxDashboards;

  /** True when the user has reached their dataset limit */
  const datasetsAtLimit =
    limits.maxDatasets !== null && usage.datasets >= limits.maxDatasets;

  /**
   * isAtLimit('dashboards') — returns true if creating more is blocked.
   * isAtLimit('datasets')   — same for datasets.
   */
  function isAtLimit(resource: 'dashboards' | 'datasets'): boolean {
    return resource === 'dashboards' ? dashboardsAtLimit : datasetsAtLimit;
  }

  /**
   * canFeature('publicSharing') → true if the user's plan allows that feature.
   * canFeature('customThemes')  → same.
   */
  function canFeature(key: FeatureKey): boolean {
    return Boolean(limits[key]);
  }

  /**
   * canExport('pdf') → true if plan permits PDF exports.
   */
  function canExport(format: string): boolean {
    return limits.exportFormats.includes(format as 'png' | 'pdf' | 'csv' | 'json');
  }

  const isPro = plan === 'pro' || plan === 'enterprise';

  return {
    plan,
    limits,
    usage,
    isLoading,
    isPro,
    dashboardsAtLimit,
    datasetsAtLimit,
    isAtLimit,
    canFeature,
    canExport,
  };
}
