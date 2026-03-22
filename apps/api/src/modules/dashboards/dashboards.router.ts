import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { db } from '../../config/database';
import { requireAuth, type AuthRequest } from '../../middleware/auth';
import { validate }   from '../../middleware/validate';
import { AppError }   from '../../middleware/errorHandler';
import type { Dashboard } from '@neuraldash/types';

// ─── Service ──────────────────────────────────────────────────────────────────
async function toDashboard(row: Record<string, unknown>): Promise<Dashboard> {
  // Fetch widgets too
  const { rows: widgets } = await db.query(
    `SELECT id, dashboard_id AS "dashboardId", type, title, position, config, style,
            dataset_id AS "datasetId", field_mapping AS "fieldMapping",
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM widgets WHERE dashboard_id = $1 ORDER BY (position->>'layer')::int ASC`,
    [row.id]
  );
  return {
    id:          row.id as string,
    userId:      row.user_id as string,
    name:        row.name as string,
    description: row.description as string,
    theme:       row.theme as Dashboard['theme'],
    canvasConfig: row.canvas_config as Dashboard['canvasConfig'],
    shareToken:  row.share_token as string,
    isPublic:    row.is_public as boolean,
    templateId:  row.template_id as string,
    widgets,
    createdAt:   row.created_at as string,
    updatedAt:   row.updated_at as string,
  };
}

export const dashboardsService = {
  async list(userId: string): Promise<Dashboard[]> {
    const { rows } = await db.query(
      `SELECT * FROM dashboards WHERE user_id = $1 ORDER BY updated_at DESC`,
      [userId]
    );
    return Promise.all(rows.map(toDashboard));
  },

  async get(id: string, userId: string): Promise<Dashboard> {
    const { rows } = await db.query(
      `SELECT * FROM dashboards WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    if (!rows.length) throw new AppError('Dashboard not found', 404);
    return toDashboard(rows[0]);
  },

  async create(userId: string, name: string, description?: string): Promise<Dashboard> {
    const { rows } = await db.query(
      `INSERT INTO dashboards (id, user_id, name, description)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [uuid(), userId, name, description ?? null]
    );
    return toDashboard(rows[0]);
  },

  async update(id: string, userId: string, patch: Partial<Dashboard>): Promise<Dashboard> {
    const { rows } = await db.query(
      `UPDATE dashboards
       SET name         = COALESCE($3, name),
           description  = COALESCE($4, description),
           theme        = COALESCE($5::jsonb, theme),
           canvas_config= COALESCE($6::jsonb, canvas_config),
           updated_at   = now()
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [
        id, userId,
        patch.name        ?? null,
        patch.description ?? null,
        patch.theme       ? JSON.stringify(patch.theme) : null,
        patch.canvasConfig? JSON.stringify(patch.canvasConfig) : null,
      ]
    );
    if (!rows.length) throw new AppError('Dashboard not found', 404);
    return toDashboard(rows[0]);
  },

  async delete(id: string, userId: string): Promise<void> {
    const { rowCount } = await db.query(
      `DELETE FROM dashboards WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    if (!rowCount) throw new AppError('Dashboard not found', 404);
  },

  async duplicate(id: string, userId: string): Promise<Dashboard> {
    const source = await this.get(id, userId);
    const newId  = uuid();

    await db.query(
      `INSERT INTO dashboards (id, user_id, name, description, theme, canvas_config)
       SELECT $1, user_id, name || ' (copy)', description, theme, canvas_config
       FROM dashboards WHERE id = $2`,
      [newId, id]
    );

    // Duplicate widgets
    if (source.widgets?.length) {
      for (const w of source.widgets) {
        await db.query(
          `INSERT INTO widgets (id, dashboard_id, type, title, position, config, style, dataset_id, field_mapping)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9::jsonb)`,
          [uuid(), newId, w.type, w.title,
           JSON.stringify(w.position), JSON.stringify(w.config),
           JSON.stringify(w.style), w.datasetId ?? null, JSON.stringify(w.fieldMapping)]
        );
      }
    }

    return this.get(newId, userId);
  },

  async share(id: string, userId: string, isPublic: boolean): Promise<string> {
    const token = uuid().replace(/-/g, '');
    await db.query(
      `UPDATE dashboards SET share_token = $3, is_public = $4, updated_at = now()
       WHERE id = $1 AND user_id = $2`,
      [id, userId, isPublic ? token : null, isPublic]
    );
    return token;
  },
};

import { assertCanCreateDashboard, assertCanSharePublicly } from '../../services/planGating';

// ─── Router ───────────────────────────────────────────────────────────────────
export const dashboardsRouter = Router();
dashboardsRouter.use(requireAuth);

const createSchema = z.object({ name: z.string().min(1).max(255), description: z.string().optional() });
const updateSchema = z.object({
  name:         z.string().min(1).max(255).optional(),
  description:  z.string().optional(),
  theme:        z.record(z.string()).optional(),
  canvasConfig: z.record(z.unknown()).optional(),
});

dashboardsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const data = await dashboardsService.list(req.userId!);
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

dashboardsRouter.post('/', validate(createSchema), async (req: AuthRequest, res, next) => {
  try {
    await assertCanCreateDashboard(req.userId!);
    const data = await dashboardsService.create(req.userId!, req.body.name, req.body.description);
    res.status(201).json({ success: true, data });
  } catch (e) { next(e); }
});

dashboardsRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const data = await dashboardsService.get(req.params.id, req.userId!);
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

dashboardsRouter.patch('/:id', validate(updateSchema), async (req: AuthRequest, res, next) => {
  try {
    const data = await dashboardsService.update(req.params.id, req.userId!, req.body);
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

dashboardsRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    await dashboardsService.delete(req.params.id, req.userId!);
    res.json({ success: true, message: 'Dashboard deleted' });
  } catch (e) { next(e); }
});

dashboardsRouter.post('/:id/duplicate', async (req: AuthRequest, res, next) => {
  try {
    const data = await dashboardsService.duplicate(req.params.id, req.userId!);
    res.status(201).json({ success: true, data });
  } catch (e) { next(e); }
});

dashboardsRouter.post('/:id/share', async (req: AuthRequest, res, next) => {
  try {
    const { isPublic = true } = req.body;
    if (isPublic) await assertCanSharePublicly(req.userId!);
    const shareToken = await dashboardsService.share(req.params.id, req.userId!, isPublic);
    res.json({ success: true, data: { shareToken } });
  } catch (e) { next(e); }
});
