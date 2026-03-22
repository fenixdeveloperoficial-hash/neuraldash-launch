-- =============================================================================
-- NeuralDash Studio — Complete Database Schema
-- PostgreSQL 15+
-- =============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- USERS
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  email               TEXT        UNIQUE NOT NULL,
  name                TEXT        NOT NULL,
  password_hash       TEXT        NOT NULL,
  avatar_url          TEXT,
  plan                TEXT        NOT NULL DEFAULT 'free'
                                  CHECK (plan IN ('free','pro','enterprise')),
  -- Subscription lifecycle: active | trialing | past_due | canceled | none
  subscription_status TEXT        NOT NULL DEFAULT 'active'
                                  CHECK (subscription_status IN ('active','trialing','past_due','canceled','none')),
  -- Null = plan never expires (free plan or lifetime grant)
  plan_expires_at     TIMESTAMPTZ,
  -- Opaque billing-provider reference (Stripe subscription ID, etc.) — optional
  subscription_id     TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- =============================================================================
-- DATASETS  (must come before dashboards/widgets because widgets FK datasets)
-- =============================================================================
CREATE TABLE IF NOT EXISTS datasets (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL,
  columns     JSONB       NOT NULL DEFAULT '[]',
  row_count   INTEGER     NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_datasets_user_id ON datasets(user_id);

-- =============================================================================
-- DASHBOARDS
-- =============================================================================
CREATE TABLE IF NOT EXISTS dashboards (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT        NOT NULL,
  description   TEXT,
  theme         JSONB       NOT NULL DEFAULT '{}',
  canvas_config JSONB       NOT NULL DEFAULT '{"zoom":1,"offsetX":0,"offsetY":0,"snapGrid":true,"gridSize":8,"background":"dots"}',
  share_token   TEXT        UNIQUE,
  is_public     BOOLEAN     NOT NULL DEFAULT FALSE,
  template_id   UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dashboards_user_id    ON dashboards(user_id);
CREATE INDEX IF NOT EXISTS idx_dashboards_share_token ON dashboards(share_token) WHERE share_token IS NOT NULL;

-- =============================================================================
-- WIDGETS  (after datasets so FK datasets.id is valid)
-- =============================================================================
CREATE TABLE IF NOT EXISTS widgets (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  dashboard_id  UUID        NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
  type          TEXT        NOT NULL,
  title         TEXT        NOT NULL DEFAULT 'Untitled',
  position      JSONB       NOT NULL DEFAULT '{"x":0,"y":0,"w":6,"h":5,"layer":0}',
  config        JSONB       NOT NULL DEFAULT '{}',
  style         JSONB       NOT NULL DEFAULT '{}',
  dataset_id    UUID        REFERENCES datasets(id) ON DELETE SET NULL,
  field_mapping JSONB       NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_widgets_dashboard_id ON widgets(dashboard_id);
CREATE INDEX IF NOT EXISTS idx_widgets_dataset_id   ON widgets(dataset_id) WHERE dataset_id IS NOT NULL;

-- =============================================================================
-- DATASET ROWS
-- =============================================================================
CREATE TABLE IF NOT EXISTS dataset_rows (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id  UUID        NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  row_index   INTEGER     NOT NULL,
  data        JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dataset_rows_dataset_id  ON dataset_rows(dataset_id);
CREATE INDEX IF NOT EXISTS idx_dataset_rows_idx         ON dataset_rows(dataset_id, row_index);
CREATE INDEX IF NOT EXISTS idx_dataset_rows_data_gin    ON dataset_rows USING GIN(data);

-- Unique row index per dataset
ALTER TABLE dataset_rows
  ADD CONSTRAINT uq_dataset_row_index UNIQUE (dataset_id, row_index)
  DEFERRABLE INITIALLY DEFERRED;

-- =============================================================================
-- RULES
-- =============================================================================
CREATE TABLE IF NOT EXISTS rules (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  widget_id    UUID        NOT NULL REFERENCES widgets(id) ON DELETE CASCADE,
  name         TEXT        NOT NULL,
  conditions   JSONB       NOT NULL DEFAULT '[]',
  logic        TEXT        NOT NULL DEFAULT 'AND' CHECK (logic IN ('AND','OR')),
  action       TEXT        NOT NULL CHECK (action IN ('highlight','warn','hide','badge','pulse')),
  action_color TEXT,
  message      TEXT,
  is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rules_widget_id ON rules(widget_id);

-- =============================================================================
-- TRIGGERED RULES LOG
-- =============================================================================
CREATE TABLE IF NOT EXISTS triggered_rules (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id      UUID        NOT NULL REFERENCES rules(id) ON DELETE CASCADE,
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  context      JSONB
);

CREATE INDEX IF NOT EXISTS idx_triggered_rules_rule_id ON triggered_rules(rule_id);
CREATE INDEX IF NOT EXISTS idx_triggered_rules_ts      ON triggered_rules(triggered_at DESC);

-- Auto-archive: keep only last 90 days
CREATE OR REPLACE FUNCTION purge_old_triggered_rules() RETURNS void AS $$
  DELETE FROM triggered_rules WHERE triggered_at < now() - INTERVAL '90 days';
$$ LANGUAGE sql;

-- =============================================================================
-- TEMPLATES
-- =============================================================================
CREATE TABLE IF NOT EXISTS templates (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        UNIQUE NOT NULL,
  category    TEXT        NOT NULL,
  thumbnail   TEXT,
  description TEXT,
  config      JSONB       NOT NULL DEFAULT '{}',
  tags        TEXT[]      NOT NULL DEFAULT '{}',
  is_featured BOOLEAN     NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_templates_category ON templates(category);

-- =============================================================================
-- EXPORT JOBS
-- =============================================================================
CREATE TABLE IF NOT EXISTS export_jobs (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dashboard_id  UUID        REFERENCES dashboards(id) ON DELETE SET NULL,
  format        TEXT        NOT NULL CHECK (format IN ('png','pdf','csv','json')),
  status        TEXT        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','done','error')),
  file_url      TEXT,
  error_message TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_export_jobs_user_id ON export_jobs(user_id);

-- =============================================================================
-- UPDATED_AT TRIGGER
-- =============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  CREATE TRIGGER trg_users_updated_at      BEFORE UPDATE ON users      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_dashboards_updated_at BEFORE UPDATE ON dashboards  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_widgets_updated_at    BEFORE UPDATE ON widgets     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_datasets_updated_at   BEFORE UPDATE ON datasets    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =============================================================================
-- SEED: STARTER TEMPLATES
-- name column is UNIQUE so this is safe to re-run (ON CONFLICT DO NOTHING)
-- =============================================================================
INSERT INTO templates (id, name, category, description, tags, is_featured, config) VALUES
(
  gen_random_uuid(), 'Startup Metrics', 'startup',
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
  gen_random_uuid(), 'Marketing Analytics', 'marketing',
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
  gen_random_uuid(), 'SaaS Analytics', 'saas',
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
  gen_random_uuid(), 'Ecommerce Dashboard', 'ecommerce',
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
  gen_random_uuid(), 'Finance Metrics', 'finance',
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
ON CONFLICT (name) DO NOTHING;
