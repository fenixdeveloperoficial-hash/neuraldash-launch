import { Router }  from 'express';
import { z }        from 'zod';
import { v4 as uuid } from 'uuid';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';

import { db, paginate, withTransaction } from '../../config/database';
import { assertCanCreateDataset }        from '../../services/planGating';
import { requireAuth, type AuthRequest } from '../../middleware/auth';
import { validate }   from '../../middleware/validate';
import { AppError }   from '../../middleware/errorHandler';
import { env }        from '../../config/env';
import type { Dataset, DatasetRow, DatasetColumn } from '@neuraldash/types';

// ─── Multer setup ────────────────────────────────────────────────────────────
const upload = multer({
  dest:   env.UPLOAD_DIR,
  limits: { fileSize: env.MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.csv', '.json'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

// ─── Helpers ─────────────────────────────────────────────────────────────────
function mapDataset(r: Record<string, unknown>): Dataset {
  return {
    id:        r.id as string,
    userId:    r.user_id as string,
    name:      r.name as string,
    columns:   r.columns as DatasetColumn[],
    rowCount:  Number(r.row_count),
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

// ─── Service ──────────────────────────────────────────────────────────────────
export const datasetsService = {
  async list(userId: string): Promise<Dataset[]> {
    const { rows } = await db.query(
      `SELECT * FROM datasets WHERE user_id = $1 ORDER BY updated_at DESC`,
      [userId]
    );
    return rows.map(mapDataset);
  },

  async get(id: string, userId: string): Promise<Dataset> {
    const { rows } = await db.query(
      `SELECT * FROM datasets WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    if (!rows.length) throw new AppError('Dataset not found', 404);
    return mapDataset(rows[0]);
  },

  async create(userId: string, name: string, columns: DatasetColumn[]): Promise<Dataset> {
    const { rows } = await db.query(
      `INSERT INTO datasets (id, user_id, name, columns)
       VALUES ($1, $2, $3, $4::jsonb) RETURNING *`,
      [uuid(), userId, name, JSON.stringify(columns)]
    );
    return mapDataset(rows[0]);
  },

  async update(id: string, userId: string, patch: Partial<Dataset>): Promise<Dataset> {
    const { rows } = await db.query(
      `UPDATE datasets
       SET name    = COALESCE($3, name),
           columns = COALESCE($4::jsonb, columns),
           updated_at = now()
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [id, userId, patch.name ?? null, patch.columns ? JSON.stringify(patch.columns) : null]
    );
    if (!rows.length) throw new AppError('Dataset not found', 404);
    return mapDataset(rows[0]);
  },

  async delete(id: string, userId: string): Promise<void> {
    const { rowCount } = await db.query(
      `DELETE FROM datasets WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    if (!rowCount) throw new AppError('Dataset not found', 404);
  },

  async getRows(
    id: string, userId: string,
    opts: { page: number; pageSize: number; sort?: string; filter?: string }
  ): Promise<{ rows: DatasetRow[]; total: number; page: number; pageSize: number }> {
    // Verify ownership
    await this.get(id, userId);

    const { limit, offset } = paginate({ page: opts.page, pageSize: opts.pageSize });

    let whereClause = 'WHERE dataset_id = $1';
    const params: unknown[] = [id];

    if (opts.filter) {
      params.push(`%${opts.filter}%`);
      whereClause += ` AND data::text ILIKE $${params.length}`;
    }

    // Whitelist sort field: only alphanumeric + underscore — prevents SQL injection
    const safeSortField = opts.sort && /^[a-zA-Z0-9_]{1,64}$/.test(opts.sort) ? opts.sort : null;
    const orderClause   = safeSortField
      ? `ORDER BY (data->>'${safeSortField}')::text`
      : 'ORDER BY row_index ASC';

    const [dataRes, countRes] = await Promise.all([
      db.query<DatasetRow>(
        `SELECT id, dataset_id AS "datasetId", row_index AS "rowIndex", data, created_at AS "createdAt"
         FROM dataset_rows ${whereClause} ${orderClause} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      db.query<{ count: string }>(
        `SELECT COUNT(*) FROM dataset_rows ${whereClause}`,
        params
      ),
    ]);

    return {
      rows:     dataRes.rows,
      total:    parseInt(countRes.rows[0].count, 10),
      page:     opts.page,
      pageSize: opts.pageSize,
    };
  },

  async updateCell(id: string, userId: string, rowIndex: number, column: string, value: unknown): Promise<void> {
    await this.get(id, userId);
    await db.query(
      `UPDATE dataset_rows
       SET data = jsonb_set(data, $3::text[], $4::jsonb, true)
       WHERE dataset_id = $1 AND row_index = $2`,
      [id, rowIndex, `{${column}}`, JSON.stringify(value)]
    );
  },

  async addRows(id: string, userId: string, rows: Record<string, unknown>[]): Promise<DatasetRow[]> {
    await this.get(id, userId);

    const { rows: [{ max_idx }] } = await db.query<{ max_idx: number }>(
      `SELECT COALESCE(MAX(row_index), -1) AS max_idx FROM dataset_rows WHERE dataset_id = $1`,
      [id]
    );

    const inserted: DatasetRow[] = [];
    await withTransaction(async (client) => {
      for (let i = 0; i < rows.length; i++) {
        const idx = max_idx + 1 + i;
        const { rows: r } = await client.query(
          `INSERT INTO dataset_rows (id, dataset_id, row_index, data)
           VALUES ($1, $2, $3, $4::jsonb)
           RETURNING id, dataset_id AS "datasetId", row_index AS "rowIndex", data, created_at AS "createdAt"`,
          [uuid(), id, idx, JSON.stringify(rows[i])]
        );
        inserted.push(r[0]);
      }
      // Update row count
      await client.query(
        `UPDATE datasets SET row_count = row_count + $2, updated_at = now() WHERE id = $1`,
        [id, rows.length]
      );
    });

    return inserted;
  },

  async deleteRows(id: string, userId: string, rowIndexes: number[]): Promise<void> {
    await this.get(id, userId);
    await withTransaction(async (client) => {
      await client.query(
        `DELETE FROM dataset_rows WHERE dataset_id = $1 AND row_index = ANY($2)`,
        [id, rowIndexes]
      );
      await client.query(
        `UPDATE datasets SET row_count = (SELECT COUNT(*) FROM dataset_rows WHERE dataset_id = $1), updated_at = now() WHERE id = $1`,
        [id]
      );
    });
  },

  async addColumn(id: string, userId: string, col: DatasetColumn): Promise<Dataset> {
    const ds = await this.get(id, userId);
    const columns = [...ds.columns, col];
    return this.update(id, userId, { columns });
  },

  async deleteColumn(id: string, userId: string, colId: string): Promise<Dataset> {
    const ds = await this.get(id, userId);
    const columns = ds.columns.filter((c) => c.id !== colId);
    const colName = ds.columns.find((c) => c.id === colId)?.name;
    if (colName) {
      await db.query(
        `UPDATE dataset_rows SET data = data - $2 WHERE dataset_id = $1`,
        [id, colName]
      );
    }
    return this.update(id, userId, { columns });
  },

  async importCSV(id: string, userId: string, filePath: string): Promise<{ imported: number }> {
    const ds = await this.get(id, userId);
    const content = fs.readFileSync(filePath, 'utf-8');

    return new Promise((resolve, reject) => {
      Papa.parse<Record<string, string>>(content, {
        header:         true,
        skipEmptyLines: true,
        complete: async (result) => {
          try {
            // Auto-detect columns from CSV headers
            const csvCols: DatasetColumn[] = result.meta.fields!.map((f) => ({
              id:   uuid(),
              name: f,
              type: 'text',
            }));

            // Merge columns (add new ones)
            const existingNames = new Set(ds.columns.map((c) => c.name));
            const newCols = csvCols.filter((c) => !existingNames.has(c.name));
            if (newCols.length) {
              await datasetsService.update(id, userId, {
                columns: [...ds.columns, ...newCols],
              });
            }

            await datasetsService.addRows(id, userId, result.data);
            fs.unlinkSync(filePath); // cleanup
            resolve({ imported: result.data.length });
          } catch (e) { reject(e); }
        },
        error: reject,
      });
    });
  },
};

// ─── Router ───────────────────────────────────────────────────────────────────
export const datasetsRouter = Router();
datasetsRouter.use(requireAuth);

const columnSchema = z.object({
  id:      z.string(),
  name:    z.string().min(1).max(100),
  type:    z.enum(['text','number','boolean','date','datetime','formula']),
  formula: z.string().optional(),
  width:   z.number().optional(),
  frozen:  z.boolean().optional(),
});

datasetsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await datasetsService.list(req.userId!) });
  } catch (e) { next(e); }
});

datasetsRouter.post('/', validate(z.object({
  name:    z.string().min(1).max(255),
  columns: z.array(columnSchema).default([]),
})), async (req: AuthRequest, res, next) => {
  try {
    await assertCanCreateDataset(req.userId!);
    const data = await datasetsService.create(req.userId!, req.body.name, req.body.columns);
    res.status(201).json({ success: true, data });
  } catch (e) { next(e); }
});

datasetsRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await datasetsService.get(req.params.id, req.userId!) });
  } catch (e) { next(e); }
});

datasetsRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await datasetsService.update(req.params.id, req.userId!, req.body) });
  } catch (e) { next(e); }
});

datasetsRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    await datasetsService.delete(req.params.id, req.userId!);
    res.json({ success: true, message: 'Dataset deleted' });
  } catch (e) { next(e); }
});

datasetsRouter.get('/:id/rows', async (req: AuthRequest, res, next) => {
  try {
    const page     = parseInt(String(req.query.page     ?? '1'), 10);
    const pageSize = parseInt(String(req.query.pageSize ?? '100'), 10);
    const result   = await datasetsService.getRows(req.params.id, req.userId!, {
      page, pageSize,
      sort:   String(req.query.sort   ?? ''),
      filter: String(req.query.filter ?? ''),
    });
    res.json(result);
  } catch (e) { next(e); }
});

datasetsRouter.patch('/:id/cell', validate(z.object({
  rowIndex: z.number(),
  column:   z.string().min(1),
  value:    z.unknown(),
})), async (req: AuthRequest, res, next) => {
  try {
    await datasetsService.updateCell(req.params.id, req.userId!, req.body.rowIndex, req.body.column, req.body.value);
    res.json({ success: true });
  } catch (e) { next(e); }
});

datasetsRouter.post('/:id/rows', async (req: AuthRequest, res, next) => {
  try {
    const data = await datasetsService.addRows(req.params.id, req.userId!, req.body.rows ?? [req.body]);
    res.status(201).json({ success: true, data });
  } catch (e) { next(e); }
});

datasetsRouter.delete('/:id/rows', async (req: AuthRequest, res, next) => {
  try {
    await datasetsService.deleteRows(req.params.id, req.userId!, req.body.rowIndexes);
    res.json({ success: true });
  } catch (e) { next(e); }
});

datasetsRouter.post('/:id/import', upload.single('file'), async (req: AuthRequest, res, next) => {
  try {
    if (!req.file) { res.status(400).json({ success: false, error: 'No file uploaded' }); return; }
    const result = await datasetsService.importCSV(req.params.id, req.userId!, req.file.path);
    res.json({ success: true, data: result });
  } catch (e) { next(e); }
});

datasetsRouter.post('/:id/columns', validate(columnSchema), async (req: AuthRequest, res, next) => {
  try {
    const data = await datasetsService.addColumn(req.params.id, req.userId!, req.body);
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

datasetsRouter.delete('/:id/columns/:colId', async (req: AuthRequest, res, next) => {
  try {
    const data = await datasetsService.deleteColumn(req.params.id, req.userId!, req.params.colId);
    res.json({ success: true, data });
  } catch (e) { next(e); }
});
