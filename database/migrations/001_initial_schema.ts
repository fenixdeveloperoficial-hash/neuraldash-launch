/* eslint-disable @typescript-eslint/naming-convention */
import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  // Extension
  pgm.sql('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

  // ─── users ────────────────────────────────────────────────────────────────
  pgm.createTable('users', {
    id:            { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    email:         { type: 'text', unique: true, notNull: true },
    name:          { type: 'text', notNull: true },
    password_hash: { type: 'text', notNull: true },
    avatar_url:    { type: 'text' },
    plan:          { type: 'text', notNull: true, default: "'free'", check: "plan IN ('free','pro','enterprise')" },
    created_at:    { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at:    { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('users', 'email');

  // ─── datasets (must come before dashboards/widgets — widgets FK → datasets) ──
  pgm.createTable('datasets', {
    id:         { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    user_id:    { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    name:       { type: 'text', notNull: true },
    columns:    { type: 'jsonb', notNull: true, default: "'[]'" },
    row_count:  { type: 'integer', notNull: true, default: 0 },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('datasets', 'user_id');

  // ─── dashboards ───────────────────────────────────────────────────────────
  pgm.createTable('dashboards', {
    id:            { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    user_id:       { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    name:          { type: 'text', notNull: true },
    description:   { type: 'text' },
    theme:         { type: 'jsonb', notNull: true, default: "'{}'" },
    // offsetX and offsetY included so the canvas config is fully round-tripped
    canvas_config: {
      type: 'jsonb', notNull: true,
      default: `'{"zoom":1,"offsetX":0,"offsetY":0,"snapGrid":true,"gridSize":8,"background":"dots"}'`,
    },
    share_token:   { type: 'text', unique: true },
    is_public:     { type: 'boolean', notNull: true, default: false },
    template_id:   { type: 'uuid' },
    created_at:    { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at:    { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('dashboards', 'user_id');
  pgm.sql(`CREATE INDEX idx_dashboards_share_token ON dashboards(share_token) WHERE share_token IS NOT NULL`);

  // ─── widgets ──────────────────────────────────────────────────────────────
  pgm.createTable('widgets', {
    id:            { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    dashboard_id:  { type: 'uuid', notNull: true, references: 'dashboards', onDelete: 'CASCADE' },
    type:          { type: 'text', notNull: true },
    title:         { type: 'text', notNull: true, default: "'Untitled'" },
    position:      { type: 'jsonb', notNull: true, default: `'{"x":0,"y":0,"w":6,"h":5,"layer":0}'` },
    config:        { type: 'jsonb', notNull: true, default: "'{}'" },
    style:         { type: 'jsonb', notNull: true, default: "'{}'" },
    // datasets already exists at this point so FK is valid
    dataset_id:    { type: 'uuid', references: 'datasets', onDelete: 'SET NULL' },
    field_mapping: { type: 'jsonb', notNull: true, default: "'{}'" },
    created_at:    { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at:    { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('widgets', 'dashboard_id');
  pgm.createIndex('widgets', 'dataset_id');

  // ─── dataset_rows ─────────────────────────────────────────────────────────
  pgm.createTable('dataset_rows', {
    id:         { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    dataset_id: { type: 'uuid', notNull: true, references: 'datasets', onDelete: 'CASCADE' },
    row_index:  { type: 'integer', notNull: true },
    data:       { type: 'jsonb', notNull: true, default: "'{}'" },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('dataset_rows', 'dataset_id');
  pgm.createIndex('dataset_rows', ['dataset_id', 'row_index'], { unique: true });
  pgm.sql(`CREATE INDEX idx_dataset_rows_data_gin ON dataset_rows USING GIN(data)`);

  // ─── rules ────────────────────────────────────────────────────────────────
  pgm.createTable('rules', {
    id:           { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    widget_id:    { type: 'uuid', notNull: true, references: 'widgets', onDelete: 'CASCADE' },
    name:         { type: 'text', notNull: true },
    conditions:   { type: 'jsonb', notNull: true, default: "'[]'" },
    logic:        { type: 'text', notNull: true, default: "'AND'", check: "logic IN ('AND','OR')" },
    action:       { type: 'text', notNull: true },
    action_color: { type: 'text' },
    message:      { type: 'text' },
    is_active:    { type: 'boolean', notNull: true, default: true },
    created_at:   { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('rules', 'widget_id');

  // ─── triggered_rules ──────────────────────────────────────────────────────
  pgm.createTable('triggered_rules', {
    id:           { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    rule_id:      { type: 'uuid', notNull: true, references: 'rules', onDelete: 'CASCADE' },
    triggered_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    context:      { type: 'jsonb' },
  });
  pgm.createIndex('triggered_rules', 'rule_id');
  pgm.createIndex('triggered_rules', 'triggered_at');

  // ─── templates ────────────────────────────────────────────────────────────
  pgm.createTable('templates', {
    id:          { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    name:        { type: 'text', unique: true, notNull: true },  // UNIQUE so seeds are idempotent
    category:    { type: 'text', notNull: true },
    thumbnail:   { type: 'text' },
    description: { type: 'text' },
    config:      { type: 'jsonb', notNull: true, default: "'{}'" },
    tags:        { type: 'text[]', notNull: true, default: "'{}'" },
    is_featured: { type: 'boolean', notNull: true, default: false },
  });
  pgm.createIndex('templates', 'category');

  // ─── export_jobs ──────────────────────────────────────────────────────────
  pgm.createTable('export_jobs', {
    id:            { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    user_id:       { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    dashboard_id:  { type: 'uuid', references: 'dashboards', onDelete: 'SET NULL' },
    format:        { type: 'text', notNull: true, check: "format IN ('png','pdf','csv','json')" },
    status:        { type: 'text', notNull: true, default: "'pending'", check: "status IN ('pending','processing','done','error')" },
    file_url:      { type: 'text' },
    error_message: { type: 'text' },
    created_at:    { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    completed_at:  { type: 'timestamptz' },
  });
  pgm.createIndex('export_jobs', 'user_id');

  // ─── updated_at trigger ───────────────────────────────────────────────────
  pgm.sql(`
    CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN NEW.updated_at = now(); RETURN NEW; END;
    $$ LANGUAGE plpgsql;
  `);

  for (const table of ['users', 'dashboards', 'widgets', 'datasets']) {
    pgm.sql(`
      CREATE TRIGGER trg_${table}_updated_at
        BEFORE UPDATE ON ${table}
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);
  }

  // ─── Starter templates (idempotent — name is UNIQUE) ──────────────────────
  pgm.sql(`
    INSERT INTO templates (name, category, description, tags, is_featured, config) VALUES
    (
      'Startup Metrics', 'startup',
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
      'Marketing Analytics', 'marketing',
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
      'SaaS Analytics', 'saas',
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
      'Ecommerce Dashboard', 'ecommerce',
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
      'Finance Metrics', 'finance',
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
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('export_jobs',      { cascade: true });
  pgm.dropTable('templates',        { cascade: true });
  pgm.dropTable('triggered_rules',  { cascade: true });
  pgm.dropTable('rules',            { cascade: true });
  pgm.dropTable('dataset_rows',     { cascade: true });
  pgm.dropTable('widgets',          { cascade: true });
  pgm.dropTable('dashboards',       { cascade: true });
  pgm.dropTable('datasets',         { cascade: true });
  pgm.dropTable('users',            { cascade: true });
  pgm.sql(`DROP FUNCTION IF EXISTS set_updated_at CASCADE`);
  pgm.sql(`DROP FUNCTION IF EXISTS purge_old_triggered_rules CASCADE`);
}
