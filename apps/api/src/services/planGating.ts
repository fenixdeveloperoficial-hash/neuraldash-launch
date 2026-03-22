/**
 * Plan Gating Service
 *
 * Single source of truth for all feature-limit enforcement on the API side.
 * Routes call checkLimit() / assertFeature() before executing their logic.
 *
 * Architecture note
 * -----------------
 * All limit constants mirror PLAN_LIMITS from @neuraldash/types so the frontend
 * and backend stay in sync from the same source-of-truth.  If you ever add a
 * payment provider, the only change needed here is to:
 *   1. Replace the hard-coded plan column read with a billing-provider lookup.
 *   2. Populate users.subscription_id and plan on webhook receipt.
 * The gating logic itself does not change.
 */

import { db }       from '../config/database';
import { AppError } from '../middleware/errorHandler';
import type { PlanName } from '@neuraldash/types';

// ─── Limit definitions (mirror PLAN_LIMITS from types package) ───────────────
interface Limits {
  maxDashboards:   number | null;
  maxDatasets:     number | null;
  exportFormats:   string[];
  publicSharing:   boolean;
  premiumTemplates: boolean;
  customThemes:    boolean;
}

const LIMITS: Record<PlanName, Limits> = {
  free: {
    maxDashboards:   3,
    maxDatasets:     3,
    exportFormats:   ['png', 'csv', 'json'],
    publicSharing:   false,
    premiumTemplates: false,
    customThemes:    false,
  },
  pro: {
    maxDashboards:   null,
    maxDatasets:     null,
    exportFormats:   ['png', 'pdf', 'csv', 'json'],
    publicSharing:   true,
    premiumTemplates: true,
    customThemes:    true,
  },
  enterprise: {
    maxDashboards:   null,
    maxDatasets:     null,
    exportFormats:   ['png', 'pdf', 'csv', 'json'],
    publicSharing:   true,
    premiumTemplates: true,
    customThemes:    true,
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
export async function getUserPlan(userId: string): Promise<PlanName> {
  const { rows } = await db.query<{
    plan: PlanName;
    subscription_status: string;
    plan_expires_at: Date | null;
  }>(
    `SELECT plan, subscription_status, plan_expires_at FROM users WHERE id = $1`,
    [userId]
  );
  if (!rows.length) return 'free';

  const { plan, subscription_status, plan_expires_at } = rows[0];

  // A canceled or expired subscription falls back to free
  if (subscription_status === 'canceled') return 'free';
  if (subscription_status === 'past_due')  return 'free';
  if (plan_expires_at && new Date(plan_expires_at) < new Date()) return 'free';

  return plan;
}

function limitsFor(plan: PlanName): Limits {
  return LIMITS[plan] ?? LIMITS.free;
}

// ─── Count helpers ────────────────────────────────────────────────────────────
export async function countDashboards(userId: string): Promise<number> {
  const { rows } = await db.query<{ count: string }>(
    `SELECT COUNT(*) FROM dashboards WHERE user_id = $1`,
    [userId]
  );
  return parseInt(rows[0].count, 10);
}

export async function countDatasets(userId: string): Promise<number> {
  const { rows } = await db.query<{ count: string }>(
    `SELECT COUNT(*) FROM datasets WHERE user_id = $1`,
    [userId]
  );
  return parseInt(rows[0].count, 10);
}

// ─── Gate functions ───────────────────────────────────────────────────────────

/**
 * Throws a plan-upgrade AppError if the user has reached their dashboard limit.
 */
export async function assertCanCreateDashboard(userId: string): Promise<void> {
  const plan   = await getUserPlan(userId);
  const limits = limitsFor(plan);
  if (limits.maxDashboards === null) return; // unlimited

  const count = await countDashboards(userId);
  if (count >= limits.maxDashboards) {
    throw new AppError(
      `Free plan is limited to ${limits.maxDashboards} dashboards. Upgrade to Pro for unlimited dashboards.`,
      403,
      'PLAN_LIMIT_DASHBOARDS'
    );
  }
}

/**
 * Throws a plan-upgrade AppError if the user has reached their dataset limit.
 */
export async function assertCanCreateDataset(userId: string): Promise<void> {
  const plan   = await getUserPlan(userId);
  const limits = limitsFor(plan);
  if (limits.maxDatasets === null) return;

  const count = await countDatasets(userId);
  if (count >= limits.maxDatasets) {
    throw new AppError(
      `Free plan is limited to ${limits.maxDatasets} datasets. Upgrade to Pro for unlimited datasets.`,
      403,
      'PLAN_LIMIT_DATASETS'
    );
  }
}

/**
 * Throws if the export format is not available on the user's plan.
 */
export async function assertCanExport(
  userId: string,
  format: string
): Promise<void> {
  const plan   = await getUserPlan(userId);
  const limits = limitsFor(plan);
  if (!limits.exportFormats.includes(format)) {
    throw new AppError(
      `${format.toUpperCase()} export requires a Pro plan.`,
      403,
      'PLAN_LIMIT_EXPORT_FORMAT'
    );
  }
}

/**
 * Throws if public dashboard sharing is not available on the user's plan.
 */
export async function assertCanSharePublicly(userId: string): Promise<void> {
  const plan   = await getUserPlan(userId);
  const limits = limitsFor(plan);
  if (!limits.publicSharing) {
    throw new AppError(
      'Public dashboard sharing requires a Pro plan.',
      403,
      'PLAN_LIMIT_PUBLIC_SHARING'
    );
  }
}

/**
 * Returns the full usage summary for a user — used by the /users/usage endpoint.
 */
export async function getUserUsage(userId: string): Promise<{
  plan:          PlanName;
  limits:        Limits;
  usage: {
    dashboards:  number;
    datasets:    number;
  };
}> {
  const plan = await getUserPlan(userId);
  const [dashboards, datasets] = await Promise.all([
    countDashboards(userId),
    countDatasets(userId),
  ]);
  return {
    plan,
    limits:    limitsFor(plan),
    usage:     { dashboards, datasets },
  };
}
