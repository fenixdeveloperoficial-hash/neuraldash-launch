import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { db } from '../../config/database';
import { requireAuth, type AuthRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { AppError } from '../../middleware/errorHandler';
import type { Template, Dashboard } from '@neuraldash/types';

// ─── Map raw DB row → camelCase Template ─────────────────────────────────────
function mapTemplate(row: Record<string, unknown>): Template {
  return {
    id:          row.id          as string,
    name:        row.name        as string,
    category:    row.category    as string,
    thumbnail:   row.thumbnail   as string | undefined,
    description: row.description as string | undefined,
    config:      row.config      as Partial<Dashboard>,
    tags:        (row.tags ?? []) as string[],
    isFeatured:  Boolean(row.is_featured),
  };
}

// ─── Map raw DB widget row → camelCase widget ─────────────────────────────────
// Used when returning widgets created by the apply endpoint.
function mapWidgetRow(w: Record<string, unknown>) {
  return {
    id:           w.id           as string,
    dashboardId:  w.dashboard_id as string,
    type:         w.type         as string,
    title:        w.title        as string,
    position:     w.position,
    config:       w.config,
    style:        w.style,
    datasetId:    (w.dataset_id  as string | null) ?? undefined,
    fieldMapping: w.field_mapping,
    createdAt:    w.created_at   as Date,
    updatedAt:    w.updated_at   as Date,
  };
}

// ─── Map raw dashboard row → camelCase Dashboard (with widgets) ───────────────
async function mapDashboardRow(row: Record<string, unknown>): Promise<Dashboard> {
  const { rows: widgetRows } = await db.query(
    `SELECT * FROM widgets WHERE dashboard_id = $1 ORDER BY (position->>'layer')::int ASC NULLS LAST`,
    [row.id]
  );
  return {
    id:           row.id          as string,
    userId:       row.user_id     as string,
    name:         row.name        as string,
    description:  (row.description as string | null) ?? undefined,
    theme:        (row.theme ?? {}) as Dashboard['theme'],
    canvasConfig: row.canvas_config as Dashboard['canvasConfig'],
    shareToken:   (row.share_token as string | null) ?? undefined,
    isPublic:     Boolean(row.is_public),
    templateId:   (row.template_id as string | null) ?? undefined,
    widgets:      widgetRows.map(mapWidgetRow) as Dashboard['widgets'],
    createdAt:    row.created_at as unknown as string,
    updatedAt:    row.updated_at as unknown as string,
  };
}

export const templatesRouter = Router();

// ─── GET /templates — list all templates ─────────────────────────────────────
templatesRouter.get('/', async (_req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT * FROM templates ORDER BY is_featured DESC, name ASC`
    );
    res.json({ success: true, data: rows.map(mapTemplate) });
  } catch (e) { next(e); }
});

// ─── GET /templates/:id — single template ────────────────────────────────────
templatesRouter.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT * FROM templates WHERE id = $1`,
      [req.params.id]
    );
    if (!rows.length) throw new AppError('Template not found', 404);
    res.json({ success: true, data: mapTemplate(rows[0]) });
  } catch (e) { next(e); }
});

// ─── POST /templates/:id/apply — create dashboard from template ──────────────
templatesRouter.post(
  '/:id/apply',
  requireAuth,
  validate(z.object({ name: z.string().min(1).max(255).optional() })),
  async (req: AuthRequest, res, next) => {
    try {
      const { rows: tmplRows } = await db.query(
        `SELECT * FROM templates WHERE id = $1`,
        [req.params.id]
      );
      if (!tmplRows.length) throw new AppError('Template not found', 404);

      const tmpl      = tmplRows[0];
      const tplConfig = tmpl.config as Record<string, unknown>;
      const newDashId = uuid();

      // Derive dashboard name: explicit body.name > template config name > template name
      const dashName = (req.body.name ?? (tplConfig.name as string | undefined) ?? tmpl.name) as string;

      await db.query(
        `INSERT INTO dashboards
           (id, user_id, name, description, theme, canvas_config, template_id)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
        [
          newDashId,
          req.userId,
          dashName,
          (tplConfig.description as string | null) ?? null,
          JSON.stringify(tplConfig.theme ?? {}),
          JSON.stringify(tplConfig.canvasConfig ?? {}),
          tmpl.id,
        ]
      );

      // Create widgets from template config
      const templateWidgets = (tplConfig.widgets as Array<Record<string, unknown>> | undefined) ?? [];
      for (const w of templateWidgets) {
        await db.query(
          `INSERT INTO widgets
             (id, dashboard_id, type, title, position, config, style, field_mapping)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb)`,
          [
            uuid(),
            newDashId,
            w.type,
            w.title ?? 'Untitled Widget',
            JSON.stringify(w.position ?? { x: 0, y: 0, w: 6, h: 5, layer: 0 }),
            JSON.stringify(w.config ?? {}),
            JSON.stringify(w.style ?? {}),
            JSON.stringify(w.fieldMapping ?? {}),
          ]
        );
      }

      // Return fully-shaped camelCase Dashboard (same shape as dashboardsService.get)
      const { rows: dashRows } = await db.query(
        `SELECT * FROM dashboards WHERE id = $1`,
        [newDashId]
      );
      const dashboard = await mapDashboardRow(dashRows[0]);
      res.status(201).json({ success: true, data: dashboard });
    } catch (e) { next(e); }
  }
);
