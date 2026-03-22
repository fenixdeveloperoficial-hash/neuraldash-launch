import { Router } from 'express';
import { db } from '../../config/database';
import { AppError } from '../../middleware/errorHandler';

export const publicRouter = Router();

// ─── GET /public/:token — read-only public dashboard by share token ───────────
publicRouter.get('/:token', async (req, res, next) => {
  try {
    // Fetch dashboard row
    const { rows } = await db.query(
      `SELECT * FROM dashboards WHERE share_token = $1 AND is_public = true`,
      [req.params.token]
    );
    if (!rows.length) {
      throw new AppError('Dashboard not found or not public', 404);
    }

    const row = rows[0];

    // Fetch widgets with explicit camelCase column aliases.
    // Using SELECT * would return snake_case keys (field_mapping, dataset_id, etc.)
    // which breaks the frontend Widget type — fieldMapping would be undefined
    // and all charts would fall back to sample data on the public page.
    const { rows: widgetRows } = await db.query(
      `SELECT
         id,
         dashboard_id  AS "dashboardId",
         type,
         title,
         position,
         config,
         style,
         dataset_id    AS "datasetId",
         field_mapping AS "fieldMapping",
         created_at    AS "createdAt",
         updated_at    AS "updatedAt"
       FROM widgets
       WHERE dashboard_id = $1
       ORDER BY (position->>'layer')::int ASC NULLS LAST`,
      [row.id]
    );

    res.json({
      success: true,
      data: {
        id:           row.id,
        name:         row.name,
        description:  row.description ?? undefined,
        theme:        row.theme ?? {},
        canvasConfig: row.canvas_config,
        isPublic:     row.is_public,
        widgets:      widgetRows,
        createdAt:    row.created_at,
        updatedAt:    row.updated_at,
      },
    });
  } catch (e) { next(e); }
});
