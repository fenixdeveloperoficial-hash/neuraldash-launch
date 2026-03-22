import { Pool, type PoolClient } from 'pg';
import { env } from './env';

export const db = new Pool({
  connectionString: env.DATABASE_URL,
  max:              20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl: env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : false,
});

db.on('error', (err) => {
  console.error('Unexpected pool error:', err);
});

// ─── Helper: run a transaction ───────────────────────────────────────────────
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── Helper: set RLS context for current request ─────────────────────────────
export async function setUserContext(client: PoolClient, userId: string): Promise<void> {
  await client.query(`SELECT set_config('app.user_id', $1, true)`, [userId]);
}

// ─── Helper: paginated query ─────────────────────────────────────────────────
export interface PaginationParams {
  page:     number;
  pageSize: number;
}

export function paginate({ page, pageSize }: PaginationParams) {
  const safePage = Math.max(1, page);
  const safeSize = Math.min(500, Math.max(1, pageSize));
  return {
    limit:  safeSize,
    offset: (safePage - 1) * safeSize,
  };
}
