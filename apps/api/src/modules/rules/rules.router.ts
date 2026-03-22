import { Router }    from 'express';
import { z }          from 'zod';
import { v4 as uuid } from 'uuid';
import { db }         from '../../config/database';
import { requireAuth, type AuthRequest } from '../../middleware/auth';
import { validate }   from '../../middleware/validate';
import { AppError }   from '../../middleware/errorHandler';
import type { Rule, RuleCondition, RuleOperator } from '@neuraldash/types';

// ─── Rule Engine ─────────────────────────────────────────────────────────────
function evalCondition(condition: RuleCondition, value: number): boolean {
  const { operator, value: target } = condition;
  const t = Number(target);
  switch (operator as RuleOperator) {
    case '>':  return value > t;
    case '<':  return value < t;
    case '>=': return value >= t;
    case '<=': return value <= t;
    case '==': return value === t;
    case '!=': return value !== t;
    default:   return false;
  }
}

function aggregate(values: number[], mode: string): number {
  if (!values.length) return 0;
  switch (mode) {
    case 'sum':       return values.reduce((a, b) => a + b, 0);
    case 'avg':       return values.reduce((a, b) => a + b, 0) / values.length;
    case 'min':       return Math.min(...values);
    case 'max':       return Math.max(...values);
    case 'count':     return values.length;
    case 'last':      return values[values.length - 1];
    case 'delta_pct': {
      const prev = values[values.length - 2] ?? values[0];
      const curr = values[values.length - 1];
      return prev !== 0 ? ((curr - prev) / Math.abs(prev)) * 100 : 0;
    }
    default: return values[values.length - 1];
  }
}

export const ruleEngine = {
  async evaluateWidget(widgetId: string): Promise<Rule[]> {
    // Get rules for widget
    const { rows: rules } = await db.query<Rule & { conditions: RuleCondition[]; logic: string }>(
      `SELECT r.*, w.dataset_id, w.field_mapping
       FROM rules r
       JOIN widgets w ON w.id = r.widget_id
       WHERE r.widget_id = $1 AND r.is_active = true`,
      [widgetId]
    );

    const triggered: Rule[] = [];

    for (const rule of rules) {
      const { conditions, logic, dataset_id: datasetId, field_mapping: fm } = rule as unknown as {
        conditions: RuleCondition[];
        logic: 'AND' | 'OR';
        dataset_id: string;
        field_mapping: { yAxis?: string; valueField?: string };
      };

      if (!datasetId) continue;

      // Fetch dataset values — whitelist field name to prevent injection
      const rawField  = fm?.yAxis ?? fm?.valueField ?? 'value';
      const safeField = /^[a-zA-Z0-9_]{1,64}$/.test(rawField) ? rawField : 'value';
      const { rows: dataRows } = await db.query(
        `SELECT (data->>'${safeField}')::float AS val
         FROM dataset_rows WHERE dataset_id = $1 AND data ? '${safeField}'
         ORDER BY row_index ASC`,
        [datasetId]
      );
      const values = dataRows.map((r: { val: string }) => parseFloat(r.val)).filter((n: number) => !isNaN(n));

      // Evaluate each condition
      const results = conditions.map((cond) => {
        const aggVal = aggregate(values, cond.aggregation ?? 'last');
        return evalCondition(cond, aggVal);
      });

      const isTriggered = logic === 'AND'
        ? results.every(Boolean)
        : results.some(Boolean);

      if (isTriggered) {
        // Log trigger
        await db.query(
          `INSERT INTO triggered_rules (id, rule_id, context) VALUES ($1, $2, $3::jsonb)`,
          [uuid(), rule.id, JSON.stringify({ widgetId, values: values.slice(-5) })]
        );
        triggered.push({ ...rule, isTriggered: true });
      }
    }

    return triggered;
  },

  async evaluateDashboard(dashboardId: string): Promise<Rule[]> {
    const { rows: widgets } = await db.query(
      `SELECT id FROM widgets WHERE dashboard_id = $1`,
      [dashboardId]
    );
    const allTriggered: Rule[] = [];
    for (const w of widgets) {
      const t = await ruleEngine.evaluateWidget(w.id);
      allTriggered.push(...t);
    }
    return allTriggered;
  },
};

// ─── Router ───────────────────────────────────────────────────────────────────
export const rulesRouter = Router();
rulesRouter.use(requireAuth);

const conditionSchema = z.object({
  field:       z.string(),
  operator:    z.enum(['>', '<', '>=', '<=', '==', '!=', 'contains', 'not_contains', 'is_null', 'is_not_null']),
  value:       z.union([z.string(), z.number(), z.boolean(), z.null()]),
  aggregation: z.enum(['sum','avg','min','max','last','count','delta_pct']).optional(),
});

const createSchema = z.object({
  widgetId:    z.string().uuid(),
  name:        z.string().min(1),
  conditions:  z.array(conditionSchema).min(1),
  logic:       z.enum(['AND', 'OR']).default('AND'),
  action:      z.enum(['highlight','warn','hide','badge','pulse']),
  actionColor: z.string().optional(),
  message:     z.string().optional(),
  isActive:    z.boolean().default(true),
});

rulesRouter.get('/:widgetId', async (req: AuthRequest, res, next) => {
  try {
    // Verify widget ownership via JOIN
    const { rows } = await db.query(
      `SELECT r.* FROM rules r
       JOIN widgets w ON w.id = r.widget_id
       JOIN dashboards d ON d.id = w.dashboard_id
       WHERE r.widget_id = $1 AND d.user_id = $2
       ORDER BY r.created_at ASC`,
      [req.params.widgetId, req.userId]
    );
    res.json({ success: true, data: rows });
  } catch (e) { next(e); }
});

rulesRouter.post('/', validate(createSchema), async (req: AuthRequest, res, next) => {
  try {
    const b = req.body;
    // Verify widget ownership
    const { rowCount } = await db.query(
      `SELECT 1 FROM widgets w JOIN dashboards d ON d.id = w.dashboard_id
       WHERE w.id = $1 AND d.user_id = $2`,
      [b.widgetId, req.userId]
    );
    if (!rowCount) throw new AppError('Widget not found', 404);

    const { rows } = await db.query(
      `INSERT INTO rules (id, widget_id, name, conditions, logic, action, action_color, message, is_active)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) RETURNING *`,
      [uuid(), b.widgetId, b.name, JSON.stringify(b.conditions),
       b.logic, b.action, b.actionColor ?? null, b.message ?? null, b.isActive]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (e) { next(e); }
});

rulesRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const { rows } = await db.query(
      `UPDATE rules r SET
         name        = COALESCE($2, name),
         conditions  = COALESCE($3::jsonb, conditions),
         action      = COALESCE($4, action),
         message     = COALESCE($5, message),
         is_active   = COALESCE($6, is_active),
         action_color= COALESCE($7, action_color)
       FROM widgets w JOIN dashboards d ON d.id = w.dashboard_id
       WHERE r.id = $1 AND r.widget_id = w.id AND d.user_id = $8 RETURNING r.*`,
      [req.params.id, req.body.name ?? null, req.body.conditions ? JSON.stringify(req.body.conditions) : null,
       req.body.action ?? null, req.body.message ?? null, req.body.isActive ?? null,
       req.body.actionColor ?? null, req.userId]
    );
    if (!rows.length) throw new AppError('Rule not found', 404);
    res.json({ success: true, data: rows[0] });
  } catch (e) { next(e); }
});

rulesRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const { rowCount } = await db.query(
      `DELETE FROM rules r USING widgets w, dashboards d
       WHERE r.id = $1 AND r.widget_id = w.id AND w.dashboard_id = d.id AND d.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (!rowCount) throw new AppError('Rule not found', 404);
    res.json({ success: true });
  } catch (e) { next(e); }
});

rulesRouter.post('/evaluate', async (req: AuthRequest, res, next) => {
  try {
    const { dashboardId, widgetId } = req.body;
    const triggered = dashboardId
      ? await ruleEngine.evaluateDashboard(dashboardId)
      : await ruleEngine.evaluateWidget(widgetId);
    res.json({ success: true, data: triggered });
  } catch (e) { next(e); }
});
