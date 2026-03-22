/**
 * NeuralDash Studio — Development Seed Script
 * Creates a demo user, sample datasets, dashboards, and starter templates.
 *
 * Run: npm run db:seed
 */

import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';

const db = new Pool({ connectionString: process.env.DATABASE_URL });

const TEMPLATES = [
  {
    name: 'Startup Metrics',
    category: 'startup',
    description: 'Track your key startup KPIs: MRR, churn, growth, and user acquisition.',
    tags: ['startup', 'metrics', 'kpi'],
    isFeatured: true,
    config: {
      name: 'Startup Metrics',
      widgets: [
        { type: 'metric_card', title: 'MRR', position: { x: 0, y: 0, w: 4, h: 3, layer: 0 }, config: { prefix: '$', aggregation: 'last' }, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'Active Users', position: { x: 4, y: 0, w: 4, h: 3, layer: 0 }, config: { aggregation: 'last' }, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'Churn Rate', position: { x: 8, y: 0, w: 4, h: 3, layer: 0 }, config: { suffix: '%', aggregation: 'last' }, style: {}, fieldMapping: {} },
        { type: 'line_chart', title: 'Revenue Growth', position: { x: 0, y: 3, w: 12, h: 7, layer: 0 }, config: { smooth: true }, style: {}, fieldMapping: {} },
        { type: 'bar_chart', title: 'User Signups by Month', position: { x: 0, y: 10, w: 8, h: 6, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'donut_chart', title: 'Traffic Sources', position: { x: 8, y: 10, w: 4, h: 6, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
      ],
    },
  },
  {
    name: 'Marketing Analytics',
    category: 'marketing',
    description: 'Visualize your campaign performance, conversion funnels, and channel ROI.',
    tags: ['marketing', 'campaigns', 'funnel'],
    isFeatured: true,
    config: {
      name: 'Marketing Analytics',
      widgets: [
        { type: 'funnel', title: 'Conversion Funnel', position: { x: 0, y: 0, w: 6, h: 8, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'area_chart', title: 'Sessions Over Time', position: { x: 6, y: 0, w: 6, h: 8, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'pie_chart', title: 'Channel Mix', position: { x: 0, y: 8, w: 5, h: 7, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'bar_chart', title: 'Campaign Performance', position: { x: 5, y: 8, w: 7, h: 7, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
      ],
    },
  },
  {
    name: 'SaaS Analytics',
    category: 'saas',
    description: 'MRR expansion, NPS, feature adoption, and cohort retention at a glance.',
    tags: ['saas', 'retention', 'cohort'],
    isFeatured: false,
    config: {
      name: 'SaaS Analytics',
      widgets: [
        { type: 'gauge', title: 'NPS Score', position: { x: 0, y: 0, w: 5, h: 6, layer: 0 }, config: { min: 0, max: 100 }, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'ARR', position: { x: 5, y: 0, w: 4, h: 3, layer: 0 }, config: { prefix: '$' }, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'DAU', position: { x: 9, y: 0, w: 3, h: 3, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'heatmap', title: 'Feature Usage Heatmap', position: { x: 0, y: 6, w: 12, h: 7, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'line_chart', title: 'MRR Expansion', position: { x: 5, y: 3, w: 7, h: 6, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
      ],
    },
  },
  {
    name: 'Ecommerce Dashboard',
    category: 'ecommerce',
    description: 'Orders, revenue, top products, and cart abandonment in one view.',
    tags: ['ecommerce', 'orders', 'revenue'],
    isFeatured: false,
    config: {
      name: 'Ecommerce Dashboard',
      widgets: [
        { type: 'metric_card', title: 'Today Revenue', position: { x: 0, y: 0, w: 3, h: 3, layer: 0 }, config: { prefix: '$' }, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'Orders', position: { x: 3, y: 0, w: 3, h: 3, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'Avg Order Value', position: { x: 6, y: 0, w: 3, h: 3, layer: 0 }, config: { prefix: '$' }, style: {}, fieldMapping: {} },
        { type: 'progress_bar', title: 'Monthly Target', position: { x: 9, y: 0, w: 3, h: 3, layer: 0 }, config: { target: 50000 }, style: {}, fieldMapping: {} },
        { type: 'area_chart', title: 'Revenue by Day', position: { x: 0, y: 3, w: 8, h: 6, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'donut_chart', title: 'Top Categories', position: { x: 8, y: 3, w: 4, h: 6, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'data_table', title: 'Recent Orders', position: { x: 0, y: 9, w: 12, h: 7, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
      ],
    },
  },
  {
    name: 'Finance Metrics',
    category: 'finance',
    description: 'P&L overview, cash flow, budget vs actuals, and key financial KPIs.',
    tags: ['finance', 'budget', 'cashflow'],
    isFeatured: false,
    config: {
      name: 'Finance Metrics',
      widgets: [
        { type: 'metric_card', title: 'Revenue', position: { x: 0, y: 0, w: 4, h: 3, layer: 0 }, config: { prefix: '$' }, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'Expenses', position: { x: 4, y: 0, w: 4, h: 3, layer: 0 }, config: { prefix: '$' }, style: {}, fieldMapping: {} },
        { type: 'metric_card', title: 'Net Profit', position: { x: 8, y: 0, w: 4, h: 3, layer: 0 }, config: { prefix: '$' }, style: {}, fieldMapping: {} },
        { type: 'bar_chart', title: 'Revenue vs Expenses', position: { x: 0, y: 3, w: 8, h: 7, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'gauge', title: 'Burn Rate', position: { x: 8, y: 3, w: 4, h: 7, layer: 0 }, config: { min: 0, max: 100 }, style: {}, fieldMapping: {} },
        { type: 'radar_chart', title: 'Budget Variance', position: { x: 0, y: 10, w: 6, h: 7, layer: 0 }, config: {}, style: {}, fieldMapping: {} },
        { type: 'progress_bar', title: 'Annual Budget Used', position: { x: 6, y: 10, w: 6, h: 3, layer: 0 }, config: { target: 1000000 }, style: {}, fieldMapping: {} },
      ],
    },
  },
];

async function seed() {
  console.log('🌱  Seeding NeuralDash database…\n');

  let templateCount = 0;
  for (const t of TEMPLATES) {
    const { rowCount } = await db.query(
      `INSERT INTO templates (id, name, category, description, tags, is_featured, config)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
       ON CONFLICT (name) DO NOTHING`,
      [uuid(), t.name, t.category, t.description, t.tags, t.isFeatured, JSON.stringify(t.config)]
    );
    if (rowCount) templateCount++;
  }
  console.log(`✅  Templates:  ${templateCount} inserted (${TEMPLATES.length - templateCount} already existed)`);

  const passwordHash = await bcrypt.hash('demo1234', 10);

  await db.query(
    `INSERT INTO users (id, email, name, password_hash, plan)
     VALUES ($1, 'demo@neuraldash.io', 'Demo User', $2, 'pro')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name`,
    [uuid(), passwordHash]
  );

  const {
    rows: [{ id: realUserId }],
  } = await db.query(`SELECT id FROM users WHERE email = 'demo@neuraldash.io'`);

  console.log(`✅  Demo user:  demo@neuraldash.io  /  demo1234`);

  // Dataset 1
  const monthlyRevenueDatasetId = uuid();
  await db.query(
    `INSERT INTO datasets (id, user_id, name, columns, row_count)
     VALUES ($1, $2, 'Monthly Revenue 2024', $3::jsonb, 12)
     ON CONFLICT DO NOTHING`,
    [
      monthlyRevenueDatasetId,
      realUserId,
      JSON.stringify([
        { id: uuid(), name: 'month', type: 'text' },
        { id: uuid(), name: 'revenue', type: 'number' },
        { id: uuid(), name: 'target', type: 'number' },
        { id: uuid(), name: 'expenses', type: 'number' },
        { id: uuid(), name: 'profit', type: 'formula', formula: '=[revenue] - [expenses]' },
      ]),
    ]
  );

  const {
    rows: [{ id: realMonthlyRevenueDatasetId }],
  } = await db.query(
    `SELECT id FROM datasets WHERE user_id = $1 AND name = 'Monthly Revenue 2024' LIMIT 1`,
    [realUserId]
  );

  await db.query(`DELETE FROM dataset_rows WHERE dataset_id = $1`, [realMonthlyRevenueDatasetId]);

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenues = [42000, 51000, 48000, 67000, 72000, 89000, 78000, 94000, 102000, 88000, 115000, 128000];
  const targets = [50000, 55000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000, 100000, 110000];

  for (let i = 0; i < 12; i++) {
    await db.query(
      `INSERT INTO dataset_rows (id, dataset_id, row_index, data)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [
        uuid(),
        realMonthlyRevenueDatasetId,
        i,
        JSON.stringify({
          month: months[i],
          revenue: revenues[i],
          target: targets[i],
          expenses: Math.round(revenues[i] * 0.6),
        }),
      ]
    );
  }
  console.log(`✅  Dataset:    "Monthly Revenue 2024"  (12 rows)`);

  // Dataset 2
  const userSignupsDatasetId = uuid();
  await db.query(
    `INSERT INTO datasets (id, user_id, name, columns, row_count)
     VALUES ($1, $2, 'User Signups', $3::jsonb, 10)
     ON CONFLICT DO NOTHING`,
    [
      userSignupsDatasetId,
      realUserId,
      JSON.stringify([
        { id: uuid(), name: 'week', type: 'text' },
        { id: uuid(), name: 'signups', type: 'number' },
        { id: uuid(), name: 'activated', type: 'number' },
        { id: uuid(), name: 'churned', type: 'number' },
        { id: uuid(), name: 'net_growth', type: 'formula', formula: '=[signups] - [churned]' },
      ]),
    ]
  );

  const {
    rows: [{ id: realUserSignupsDatasetId }],
  } = await db.query(
    `SELECT id FROM datasets WHERE user_id = $1 AND name = 'User Signups' LIMIT 1`,
    [realUserId]
  );

  await db.query(`DELETE FROM dataset_rows WHERE dataset_id = $1`, [realUserSignupsDatasetId]);

  const signupData = [
    { week: 'Week 1', signups: 120, activated: 98, churned: 12 },
    { week: 'Week 2', signups: 145, activated: 120, churned: 8 },
    { week: 'Week 3', signups: 98, activated: 80, churned: 15 },
    { week: 'Week 4', signups: 210, activated: 188, churned: 10 },
    { week: 'Week 5', signups: 178, activated: 155, churned: 18 },
    { week: 'Week 6', signups: 234, activated: 210, churned: 22 },
    { week: 'Week 7', signups: 267, activated: 240, churned: 19 },
    { week: 'Week 8', signups: 189, activated: 162, churned: 25 },
    { week: 'Week 9', signups: 312, activated: 280, churned: 14 },
    { week: 'Week 10', signups: 345, activated: 310, churned: 20 },
  ];

  for (let i = 0; i < signupData.length; i++) {
    await db.query(
      `INSERT INTO dataset_rows (id, dataset_id, row_index, data)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [uuid(), realUserSignupsDatasetId, i, JSON.stringify(signupData[i])]
    );
  }
  console.log(`✅  Dataset:    "User Signups"  (10 rows)`);

  // Dashboard
  const dashboardId = uuid();
  await db.query(
    `INSERT INTO dashboards (id, user_id, name, description, theme)
     VALUES ($1, $2, 'My Startup Metrics', 'Revenue & growth overview', '{}'::jsonb)
     ON CONFLICT DO NOTHING`,
    [dashboardId, realUserId]
  );

  const {
    rows: [{ id: realDashboardId }],
  } = await db.query(
    `SELECT id FROM dashboards WHERE user_id = $1 AND name = 'My Startup Metrics' LIMIT 1`,
    [realUserId]
  );

  await db.query(`DELETE FROM widgets WHERE dashboard_id = $1`, [realDashboardId]);

  const widgetDefs = [
    { type: 'metric_card', title: 'Total Revenue', pos: { x: 0, y: 0, w: 4, h: 3, layer: 0 }, cfg: { prefix: '$', aggregation: 'sum' }, fm: { valueField: 'revenue' } },
    { type: 'metric_card', title: 'Latest MRR', pos: { x: 4, y: 0, w: 4, h: 3, layer: 0 }, cfg: { prefix: '$', aggregation: 'last' }, fm: { valueField: 'revenue' } },
    { type: 'metric_card', title: 'Total Profit', pos: { x: 8, y: 0, w: 4, h: 3, layer: 0 }, cfg: { prefix: '$', aggregation: 'sum' }, fm: { valueField: 'profit' } },
    { type: 'line_chart', title: 'Revenue vs Target', pos: { x: 0, y: 3, w: 12, h: 7, layer: 0 }, cfg: { smooth: true }, fm: { xAxis: 'month', yAxis: 'revenue' } },
    { type: 'bar_chart', title: 'Monthly Expenses', pos: { x: 0, y: 10, w: 7, h: 6, layer: 0 }, cfg: {}, fm: { xAxis: 'month', yAxis: 'expenses' } },
    { type: 'donut_chart', title: 'Revenue Split', pos: { x: 7, y: 10, w: 5, h: 6, layer: 0 }, cfg: {}, fm: { labelField: 'month', valueField: 'revenue' } },
  ];

  for (const w of widgetDefs) {
    await db.query(
      `INSERT INTO widgets (id, dashboard_id, type, title, position, config, style, dataset_id, field_mapping)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9::jsonb)`,
      [
        uuid(),
        realDashboardId,
        w.type,
        w.title,
        JSON.stringify(w.pos),
        JSON.stringify(w.cfg),
        JSON.stringify({}),
        realMonthlyRevenueDatasetId,
        JSON.stringify(w.fm),
      ]
    );
  }
  console.log(`✅  Dashboard:  "My Startup Metrics"  (${widgetDefs.length} widgets)`);

  const {
    rows: [metricWidget],
  } = await db.query(
    `SELECT id FROM widgets WHERE dashboard_id = $1 AND type = 'metric_card' LIMIT 1`,
    [realDashboardId]
  );

  if (metricWidget) {
    await db.query(
      `INSERT INTO rules (id, widget_id, name, conditions, logic, action, message, is_active)
       VALUES ($1, $2, 'Revenue target warning', $3::jsonb, 'AND', 'warn', 'Revenue is below target!', true)
       ON CONFLICT DO NOTHING`,
      [
        uuid(),
        metricWidget.id,
        JSON.stringify([{ field: 'revenue', operator: '<', value: 70000, aggregation: 'last' }]),
      ]
    );
    console.log(`✅  Rule:       "Revenue target warning"`);
  }

  console.log('\n🎉  Seed complete!');
  console.log('    Login at http://localhost:3000/auth/login');
  console.log('    Email:    demo@neuraldash.io');
  console.log('    Password: demo1234');

  await db.end();
}

seed().catch((err) => {
  console.error('❌  Seed failed:', err);
  process.exit(1);
});