/* eslint-disable @typescript-eslint/naming-convention */
import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  // ─── Extend users with subscription fields ──────────────────────────────
  pgm.addColumns('users', {
    subscription_status: {
      type:    'text',
      notNull: true,
      default: "'active'",
      check:   "subscription_status IN ('active','trialing','past_due','canceled','none')",
    },
    // ISO timestamp — null means plan never expires (lifetime / internal grant)
    plan_expires_at: { type: 'timestamptz' },
    // Opaque reference for future payment provider (Stripe subscription ID, etc.)
    // Stored but never required — can be populated later without a migration
    subscription_id: { type: 'text' },
  });

  // ─── Lightweight usage-count cache ──────────────────────────────────────
  // We count dashboards and datasets live via COUNT(*) queries, which is fast
  // enough for v1 limits (free: 3/3). No counter column needed yet.
  // This comment is intentionally left to document the decision.

  // ─── Admin: make plan changeable via UPDATE without re-checking constraint
  // The existing CHECK already covers 'free'|'pro'|'enterprise'; no change needed.

  // ─── Index for fast plan lookups (e.g. list all pro users for analytics)
  pgm.createIndex('users', 'plan');
  pgm.createIndex('users', 'subscription_status');
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropIndex('users', 'subscription_status');
  pgm.dropIndex('users', 'plan');
  pgm.dropColumns('users', ['subscription_status', 'plan_expires_at', 'subscription_id']);
}
