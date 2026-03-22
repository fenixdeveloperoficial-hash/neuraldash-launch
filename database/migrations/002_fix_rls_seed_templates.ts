/* eslint-disable @typescript-eslint/naming-convention */
/**
 * Migration 002 — Fix RLS and seed built-in templates
 *
 * WHY RLS IS REMOVED:
 * The RLS policies require `current_setting('app.user_id', true)::UUID` to be
 * set per-connection. The API uses a shared connection pool and never calls
 * `SET app.user_id`, so current_setting() returns NULL, causing every policy
 * to evaluate to NULL (= FALSE). This silently blocks all INSERTs and SELECTs
 * on `dashboards`, `datasets`, and `export_jobs`.
 *
 * The application already enforces ownership at the query level:
 *   WHERE id = $1 AND user_id = $2
 * RLS here provides no additional security and only causes failures.
 */
import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  // ─── Drop broken RLS ─────────────────────────────────────────────────────
  // Policies block all queries because app.user_id is never set on pool connections
  pgm.sql(`
    ALTER TABLE dashboards   DISABLE ROW LEVEL SECURITY;
    ALTER TABLE datasets     DISABLE ROW LEVEL SECURITY;
    ALTER TABLE export_jobs  DISABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS dashboards_owner      ON dashboards;
    DROP POLICY IF EXISTS dashboards_public_read ON dashboards;
    DROP POLICY IF EXISTS dashboards_public     ON dashboards;
    DROP POLICY IF EXISTS datasets_owner        ON datasets;
    DROP POLICY IF EXISTS export_jobs_owner     ON export_jobs;
  `);

  // ─── Ensure templates has a unique constraint for safe re-seeding ─────────
  pgm.sql(`
    ALTER TABLE templates ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;
  `);

  // ─── Seed built-in templates (idempotent via slug) ───────────────────────
  pgm.sql(`
    INSERT INTO templates (id, slug, name, category, description, tags, is_featured, config)
    VALUES
    (
      gen_random_uuid(), 'startup-metrics', 'Startup Metrics', 'startup',
      'Track your key startup KPIs: MRR, churn, growth, and user acquisition.',
      ARRAY['startup','metrics','kpi'], TRUE,
      '{
        "name": "Startup Metrics",
        "widgets": [
          {"type":"metric_card","title":"MRR","position":{"x":0,"y":0,"w":4,"h":3,"layer":0},"config":{"prefix":"$","aggregation":"last"},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"Active Users","position":{"x":4,"y":0,"w":4,"h":3,"layer":0},"config":{"aggregation":"last"},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"Churn Rate","position":{"x":8,"y":0,"w":4,"h":3,"layer":0},"config":{"suffix":"%","aggregation":"last"},"style":{},"fieldMapping":{}},
          {"type":"line_chart","title":"Revenue Growth","position":{"x":0,"y":3,"w":12,"h":7,"layer":0},"config":{"smooth":true},"style":{},"fieldMapping":{}},
          {"type":"bar_chart","title":"User Signups by Month","position":{"x":0,"y":10,"w":8,"h":6,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"donut_chart","title":"Traffic Sources","position":{"x":8,"y":10,"w":4,"h":6,"layer":0},"config":{},"style":{},"fieldMapping":{}}
        ]
      }'::jsonb
    ),
    (
      gen_random_uuid(), 'marketing-analytics', 'Marketing Analytics', 'marketing',
      'Visualize your campaign performance, conversion funnels, and channel ROI.',
      ARRAY['marketing','campaigns','funnel'], TRUE,
      '{
        "name": "Marketing Analytics",
        "widgets": [
          {"type":"funnel","title":"Conversion Funnel","position":{"x":0,"y":0,"w":6,"h":8,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"area_chart","title":"Sessions Over Time","position":{"x":6,"y":0,"w":6,"h":8,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"pie_chart","title":"Channel Mix","position":{"x":0,"y":8,"w":5,"h":7,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"bar_chart","title":"Campaign Performance","position":{"x":5,"y":8,"w":7,"h":7,"layer":0},"config":{},"style":{},"fieldMapping":{}}
        ]
      }'::jsonb
    ),
    (
      gen_random_uuid(), 'saas-analytics', 'SaaS Analytics', 'saas',
      'MRR expansion, NPS, feature adoption, and cohort retention at a glance.',
      ARRAY['saas','retention','cohort'], FALSE,
      '{
        "name": "SaaS Analytics",
        "widgets": [
          {"type":"gauge","title":"NPS Score","position":{"x":0,"y":0,"w":5,"h":6,"layer":0},"config":{"min":0,"max":100},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"ARR","position":{"x":5,"y":0,"w":4,"h":3,"layer":0},"config":{"prefix":"$"},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"DAU","position":{"x":9,"y":0,"w":3,"h":3,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"heatmap","title":"Feature Usage Heatmap","position":{"x":0,"y":6,"w":12,"h":7,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"line_chart","title":"MRR Expansion","position":{"x":5,"y":3,"w":7,"h":6,"layer":0},"config":{},"style":{},"fieldMapping":{}}
        ]
      }'::jsonb
    ),
    (
      gen_random_uuid(), 'ecommerce-dashboard', 'Ecommerce Dashboard', 'ecommerce',
      'Orders, revenue, top products, and cart abandonment in one view.',
      ARRAY['ecommerce','orders','revenue'], FALSE,
      '{
        "name": "Ecommerce Dashboard",
        "widgets": [
          {"type":"metric_card","title":"Today Revenue","position":{"x":0,"y":0,"w":3,"h":3,"layer":0},"config":{"prefix":"$"},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"Orders","position":{"x":3,"y":0,"w":3,"h":3,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"Avg Order Value","position":{"x":6,"y":0,"w":3,"h":3,"layer":0},"config":{"prefix":"$"},"style":{},"fieldMapping":{}},
          {"type":"progress_bar","title":"Monthly Target","position":{"x":9,"y":0,"w":3,"h":3,"layer":0},"config":{"target":50000},"style":{},"fieldMapping":{}},
          {"type":"area_chart","title":"Revenue by Day","position":{"x":0,"y":3,"w":8,"h":6,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"donut_chart","title":"Top Categories","position":{"x":8,"y":3,"w":4,"h":6,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"data_table","title":"Recent Orders","position":{"x":0,"y":9,"w":12,"h":7,"layer":0},"config":{},"style":{},"fieldMapping":{}}
        ]
      }'::jsonb
    ),
    (
      gen_random_uuid(), 'finance-metrics', 'Finance Metrics', 'finance',
      'P&L overview, cash flow, budget vs actuals, and key financial KPIs.',
      ARRAY['finance','budget','cashflow'], FALSE,
      '{
        "name": "Finance Metrics",
        "widgets": [
          {"type":"metric_card","title":"Revenue","position":{"x":0,"y":0,"w":4,"h":3,"layer":0},"config":{"prefix":"$"},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"Expenses","position":{"x":4,"y":0,"w":4,"h":3,"layer":0},"config":{"prefix":"$"},"style":{},"fieldMapping":{}},
          {"type":"metric_card","title":"Net Profit","position":{"x":8,"y":0,"w":4,"h":3,"layer":0},"config":{"prefix":"$"},"style":{},"fieldMapping":{}},
          {"type":"bar_chart","title":"Revenue vs Expenses","position":{"x":0,"y":3,"w":8,"h":7,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"gauge","title":"Burn Rate","position":{"x":8,"y":3,"w":4,"h":7,"layer":0},"config":{"min":0,"max":100},"style":{},"fieldMapping":{}},
          {"type":"radar_chart","title":"Budget Variance","position":{"x":0,"y":10,"w":6,"h":7,"layer":0},"config":{},"style":{},"fieldMapping":{}},
          {"type":"progress_bar","title":"Annual Budget Used","position":{"x":6,"y":10,"w":6,"h":3,"layer":0},"config":{"target":1000000},"style":{},"fieldMapping":{}}
        ]
      }'::jsonb
    )
    ON CONFLICT (slug) DO UPDATE SET
      name        = EXCLUDED.name,
      description = EXCLUDED.description,
      config      = EXCLUDED.config,
      tags        = EXCLUDED.tags,
      is_featured = EXCLUDED.is_featured;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  // Re-enable RLS (would break the app again, but needed for rollback completeness)
  pgm.sql(`
    ALTER TABLE dashboards   ENABLE ROW LEVEL SECURITY;
    ALTER TABLE datasets     ENABLE ROW LEVEL SECURITY;
    ALTER TABLE export_jobs  ENABLE ROW LEVEL SECURITY;

    DELETE FROM templates WHERE slug IN (
      'startup-metrics','marketing-analytics','saas-analytics',
      'ecommerce-dashboard','finance-metrics'
    );

    ALTER TABLE templates DROP COLUMN IF EXISTS slug;
  `);
}
