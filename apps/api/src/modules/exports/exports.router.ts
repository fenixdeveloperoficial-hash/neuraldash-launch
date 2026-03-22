import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../../config/database';
import { requireAuth, type AuthRequest } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { assertCanExport } from '../../services/planGating';

export const exportsRouter = Router();
exportsRouter.use(requireAuth);

exportsRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    const { dashboardId, format } = req.body;
    if (!dashboardId || !format) {
      res.status(400).json({ success: false, error: 'dashboardId and format required' });
      return;
    }

    // Verify ownership
    const { rowCount } = await db.query(
      `SELECT 1 FROM dashboards WHERE id = $1 AND user_id = $2`,
      [dashboardId, req.userId]
    );
    if (!rowCount) throw new AppError('Dashboard not found', 404);

    // Enforce plan limits — PDF requires Pro
    await assertCanExport(req.userId!, format);

    // Create export job
    const jobId = uuid();
    await db.query(
      `INSERT INTO export_jobs (id, user_id, dashboard_id, format, status)
       VALUES ($1,$2,$3,$4,'pending')`,
      [jobId, req.userId, dashboardId, format]
    );

    // In a real system, queue a background job here (BullMQ, etc.)
    // For now, mark as done immediately for simple formats
    if (format === 'json') {
      const { rows: [dash] } = await db.query(
        `SELECT d.*,
          (SELECT json_agg(w.*) FROM widgets w WHERE w.dashboard_id = d.id) AS widgets
         FROM dashboards d WHERE d.id = $1`,
        [dashboardId]
      );
      await db.query(
        `UPDATE export_jobs SET status='done', completed_at=now() WHERE id=$1`,
        [jobId]
      );
      res.json({
        success: true,
        data: { id: jobId, status: 'done', format, payload: dash },
      });
      return;
    }

    // For PNG/PDF — mark as 'processing' (Puppeteer job would run async)
    res.status(202).json({
      success: true,
      data: { id: jobId, status: 'processing', format },
    });
  } catch (e) { next(e); }
});

exportsRouter.get('/:jobId', async (req: AuthRequest, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT * FROM export_jobs WHERE id = $1 AND user_id = $2`,
      [req.params.jobId, req.userId]
    );
    if (!rows.length) throw new AppError('Export job not found', 404);
    res.json({ success: true, data: rows[0] });
  } catch (e) { next(e); }
});
