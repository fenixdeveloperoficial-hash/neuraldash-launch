import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { db } from '../../config/database';
import { requireAuth, type AuthRequest } from '../../middleware/auth';
import { validate }   from '../../middleware/validate';
import { AppError }   from '../../middleware/errorHandler';
import type { Widget } from '@neuraldash/types';

// ─── Row mapper ───────────────────────────────────────────────────────────────
function mapRow(r: Record<string, unknown>): Widget {
  return {
    id:           r.id           as string,
    dashboardId:  r.dashboard_id as string,
    type:         r.type         as Widget['type'],
    title:        r.title        as string,
    position:     r.position     as Widget['position'],
    config:       r.config       as Record<string, unknown>,
    style:        r.style        as Widget['style'],
    datasetId:    (r.dataset_id as string | null) ?? undefined,
    fieldMapping: (r.field_mapping ?? {}) as Widget['fieldMapping'],
    createdAt:    r.created_at   as unknown as string,
    updatedAt:    r.updated_at   as unknown as string,
  };
}

// Verify dashboard ownership without exposing existence via error message
async function assertOwnership(dashboardId: string, userId: string): Promise<void> {
  const { rowCount } = await db.query(
    'SELECT 1 FROM dashboards WHERE id = $1 AND user_id = $2',
    [dashboardId, userId]
  );
  if (!rowCount) throw new AppError('Dashboard not found', 404);
}

export const widgetsRouter = Router();
widgetsRouter.use(requireAuth);

// ─── Schemas ──────────────────────────────────────────────────────────────────
const positionSchema = z.object({
  x:     z.number(),
  y:     z.number(),
  w:     z.number(),
  h:     z.number(),
  layer: z.number().default(0),
  minW:  z.number().optional(),
  minH:  z.number().optional(),
});

const createSchema = z.object({
  dashboardId:  z.string().uuid(),
  type:         z.string().min(1),
  title:        z.string().default('Untitled Widget'),
  position:     positionSchema,
  config:       z.record(z.unknown()).default({}),
  style:        z.record(z.unknown()).default({}),
  // null means "clear the dataset link"; omitted means "don't change"
  datasetId:    z.string().uuid().nullable().optional(),
  fieldMapping: z.record(z.string().optional()).default({}),
});

const updateSchema = createSchema.partial().omit({ dashboardId: true });

// ─── GET /widgets/:dashboardId ────────────────────────────────────────────────
widgetsRouter.get('/:dashboardId', async (req: AuthRequest, res, next) => {
  try {
    await assertOwnership(req.params.dashboardId, req.userId!);
    const { rows } = await db.query(
      `SELECT id, dashboard_id, type, title, position, config, style,
              dataset_id, field_mapping, created_at, updated_at
       FROM widgets
       WHERE dashboard_id = $1
       ORDER BY (position->>'layer')::int ASC NULLS LAST`,
      [req.params.dashboardId]
    );
    res.json({ success: true, data: rows.map(mapRow) });
  } catch (e) { next(e); }
});

// ─── POST /widgets ────────────────────────────────────────────────────────────
widgetsRouter.post('/', validate(createSchema), async (req: AuthRequest, res, next) => {
  try {
    const b = req.body;
    await assertOwnership(b.dashboardId, req.userId!);
    const { rows } = await db.query(
      `INSERT INTO widgets
         (id, dashboard_id, type, title, position, config, style, dataset_id, field_mapping)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8,$9::jsonb)
       RETURNING *`,
      [
        uuid(), b.dashboardId, b.type, b.title,
        JSON.stringify(b.position),
        JSON.stringify(b.config),
        JSON.stringify(b.style),
        b.datasetId ?? null,
        JSON.stringify(b.fieldMapping),
      ]
    );
    res.status(201).json({ success: true, data: mapRow(rows[0]) });
  } catch (e) { next(e); }
});

// ─── PATCH /widgets/bulk ─── must be registered BEFORE /:id ──────────────────
widgetsRouter.patch('/bulk', async (req: AuthRequest, res, next) => {
  try {
    const { widgets } = req.body as { widgets: Array<{ id: string } & Partial<Widget>> };
    if (!Array.isArray(widgets)) {
      res.status(400).json({ success: false, error: 'widgets array required' });
      return;
    }

    const updated: Widget[] = [];

    for (const w of widgets) {
      // Determine if datasetId is being explicitly set/cleared.
      // If the key is present in the patch (even as null/undefined), we write it.
      // If the key is absent, we preserve the existing value.
      const hasDatasetId   = Object.prototype.hasOwnProperty.call(w, 'datasetId');
      const datasetIdValue = hasDatasetId ? (w.datasetId ?? null) : undefined;

      const { rows } = await db.query(
        `UPDATE widgets AS w
         SET
           position      = COALESCE($2::jsonb,  w.position),
           config        = COALESCE($3::jsonb,  w.config),
           style         = COALESCE($4::jsonb,  w.style),
           title         = COALESCE($5,         w.title),
           -- $6 = new value (or NULL to clear), $7 = whether to apply it
           dataset_id    = CASE WHEN $7 THEN $6::uuid ELSE w.dataset_id END,
           field_mapping = COALESCE($8::jsonb,  w.field_mapping),
           updated_at    = now()
         FROM dashboards d
         WHERE w.id = $1
           AND w.dashboard_id = d.id
           AND d.user_id = $9
         RETURNING w.*`,
        [
          w.id,
          w.position     ? JSON.stringify(w.position)     : null,
          w.config       ? JSON.stringify(w.config)       : null,
          w.style        ? JSON.stringify(w.style)        : null,
          w.title        ?? null,
          datasetIdValue,           // $6 — the value (may be null to clear)
          hasDatasetId,             // $7 — boolean: should we apply $6?
          w.fieldMapping ? JSON.stringify(w.fieldMapping) : null,
          req.userId,
        ]
      );
      if (rows.length) updated.push(mapRow(rows[0]));
    }

    res.json({ success: true, data: updated });
  } catch (e) { next(e); }
});

// ─── PATCH /widgets/:id ───────────────────────────────────────────────────────
widgetsRouter.patch('/:id', validate(updateSchema), async (req: AuthRequest, res, next) => {
  try {
    const b = req.body;

    // Same null-clearing logic as bulk update
    const hasDatasetId   = Object.prototype.hasOwnProperty.call(b, 'datasetId');
    const datasetIdValue = hasDatasetId ? (b.datasetId ?? null) : undefined;

    const { rows } = await db.query(
      `UPDATE widgets AS w
       SET
         position      = COALESCE($2::jsonb,  w.position),
         config        = COALESCE($3::jsonb,  w.config),
         style         = COALESCE($4::jsonb,  w.style),
         title         = COALESCE($5,         w.title),
         dataset_id    = CASE WHEN $7 THEN $6::uuid ELSE w.dataset_id END,
         field_mapping = COALESCE($8::jsonb,  w.field_mapping),
         updated_at    = now()
       FROM dashboards d
       WHERE w.id = $1
         AND w.dashboard_id = d.id
         AND d.user_id = $9
       RETURNING w.*`,
      [
        req.params.id,
        b.position     ? JSON.stringify(b.position)     : null,
        b.config       ? JSON.stringify(b.config)       : null,
        b.style        ? JSON.stringify(b.style)        : null,
        b.title        ?? null,
        datasetIdValue,
        hasDatasetId,
        b.fieldMapping ? JSON.stringify(b.fieldMapping) : null,
        req.userId,
      ]
    );

    if (!rows.length) throw new AppError('Widget not found', 404);
    res.json({ success: true, data: mapRow(rows[0]) });
  } catch (e) { next(e); }
});

// ─── DELETE /widgets/:id ──────────────────────────────────────────────────────
widgetsRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const { rowCount } = await db.query(
      `DELETE FROM widgets w
       USING dashboards d
       WHERE w.id = $1
         AND w.dashboard_id = d.id
         AND d.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (!rowCount) throw new AppError('Widget not found', 404);
    res.json({ success: true, message: 'Widget deleted' });
  } catch (e) { next(e); }
});
