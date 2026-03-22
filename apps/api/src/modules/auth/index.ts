// ─── auth.service.ts ──────────────────────────────────────────────────────────
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { db } from '../../config/database';
import { jwtUtils } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { env } from '../../config/env';
import type { User, AuthTokens } from '@neuraldash/types';

// Columns selected whenever we return a User — includes all subscription fields
const USER_COLS = `
  id,
  email,
  name,
  avatar_url             AS "avatarUrl",
  plan,
  subscription_status    AS "subscriptionStatus",
  plan_expires_at        AS "planExpiresAt",
  created_at             AS "createdAt",
  updated_at             AS "updatedAt"
`;

function cleanUser(row: Record<string, unknown>): User {
  // If subscription has expired, downgrade the returned plan so the
  // frontend never renders stale Pro access.
  const expires = row.planExpiresAt ? new Date(row.planExpiresAt as string) : null;
  const status  = row.subscriptionStatus as string;
  const expired = expires && expires < new Date();
  const degraded = status === 'canceled' || status === 'past_due' || expired;

  return {
    ...row,
    plan: degraded ? 'free' : (row.plan as User['plan']),
  } as User;
}

export const authService = {
  async register(
    email: string,
    password: string,
    name: string,
  ): Promise<{ user: User; tokens: AuthTokens }> {
    const existing = await db.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    if (existing.rowCount) throw new AppError('Email already registered', 409, 'EMAIL_TAKEN');

    const hash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
    const id   = uuid();

    const { rows } = await db.query<User>(
      `INSERT INTO users (id, email, name, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING ${USER_COLS}`,
      [id, email.toLowerCase(), name, hash],
    );
    const user = cleanUser(rows[0] as unknown as Record<string, unknown>);
    return {
      user,
      tokens: {
        accessToken:  jwtUtils.signAccess(id, email),
        refreshToken: jwtUtils.signRefresh(id),
      },
    };
  },

  async login(
    email: string,
    password: string,
  ): Promise<{ user: User; tokens: AuthTokens }> {
    const { rows } = await db.query(
      `SELECT id, password_hash, ${USER_COLS}
       FROM users WHERE email = $1`,
      [email.toLowerCase()],
    );
    if (!rows.length) throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');

    const row = rows[0];
    const ok  = await bcrypt.compare(password, row.password_hash);
    if (!ok) throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');

    const { password_hash: _, ...rest } = row;
    const user = cleanUser(rest);
    return {
      user,
      tokens: {
        accessToken:  jwtUtils.signAccess(row.id, row.email),
        refreshToken: jwtUtils.signRefresh(row.id),
      },
    };
  },

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const payload = jwtUtils.verifyRefresh(refreshToken);
    const { rows } = await db.query(
      'SELECT id, email FROM users WHERE id = $1',
      [payload.sub],
    );
    if (!rows.length) throw new AppError('User not found', 404);
    return {
      accessToken:  jwtUtils.signAccess(rows[0].id, rows[0].email),
      refreshToken: jwtUtils.signRefresh(rows[0].id),
    };
  },

  async me(userId: string): Promise<User> {
    const { rows } = await db.query(
      `SELECT ${USER_COLS} FROM users WHERE id = $1`,
      [userId],
    );
    if (!rows.length) throw new AppError('User not found', 404);
    return cleanUser(rows[0] as unknown as Record<string, unknown>);
  },
};

// ─── auth.router.ts ───────────────────────────────────────────────────────────
import { Router } from 'express';
import { z } from 'zod';
import { validate }   from '../../middleware/validate';
import { requireAuth, type AuthRequest } from '../../middleware/auth';

export const authRouter = Router();

const registerSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name:     z.string().min(1).max(100),
});

const loginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { email, password, name } = req.body;
    const result = await authService.register(email, password, name);
    res.status(201).json({ success: true, data: result });
  } catch (err) { next(err); }
});

authRouter.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      res.status(400).json({ success: false, error: 'refreshToken required' });
      return;
    }
    const tokens = await authService.refresh(refreshToken);
    res.json({ success: true, data: tokens });
  } catch (err) { next(err); }
});

authRouter.get('/me', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await authService.me(req.userId!);
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
});

authRouter.post('/logout', (_req, res) => {
  res.json({ success: true, message: 'Logged out' });
});
