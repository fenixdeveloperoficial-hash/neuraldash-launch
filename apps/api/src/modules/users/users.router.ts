import { Router } from 'express';
import { db }     from '../../config/database';
import { requireAuth, type AuthRequest } from '../../middleware/auth';
import { getUserUsage } from '../../services/planGating';

export const usersRouter = Router();
usersRouter.use(requireAuth);

const USER_COLS = `
  id,
  email,
  name,
  avatar_url          AS "avatarUrl",
  plan,
  subscription_status AS "subscriptionStatus",
  plan_expires_at     AS "planExpiresAt",
  created_at          AS "createdAt",
  updated_at          AS "updatedAt"
`;

usersRouter.get('/profile', async (req: AuthRequest, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT ${USER_COLS} FROM users WHERE id = $1`,
      [req.userId],
    );
    res.json({ success: true, data: rows[0] });
  } catch (e) { next(e); }
});

usersRouter.patch('/profile', async (req: AuthRequest, res, next) => {
  try {
    const { name, avatarUrl } = req.body;
    const { rows } = await db.query(
      `UPDATE users
       SET name       = COALESCE($2, name),
           avatar_url = COALESCE($3, avatar_url),
           updated_at = now()
       WHERE id = $1
       RETURNING ${USER_COLS}`,
      [req.userId, name ?? null, avatarUrl ?? null],
    );
    res.json({ success: true, data: rows[0] });
  } catch (e) { next(e); }
});

/**
 * GET /users/usage
 * Returns the current user's plan, limits, and live usage counts.
 * The frontend polls this to drive limit banners and upgrade prompts.
 */
usersRouter.get('/usage', async (req: AuthRequest, res, next) => {
  try {
    const result = await getUserUsage(req.userId!);
    res.json({ success: true, data: result });
  } catch (e) { next(e); }
});

/**
 * POST /users/upgrade  (stub — wires payment provider later)
 *
 * In production this endpoint would:
 *   1. Create a Stripe Checkout session (or redirect to Mercado Pago, etc.)
 *   2. Return { checkoutUrl } for the frontend to redirect to
 *   3. A webhook would then call UPDATE users SET plan='pro' on success
 *
 * For now it returns a structured response that lets the frontend
 * render an appropriate message without crashing.
 */
usersRouter.post('/upgrade', async (req: AuthRequest, res, next) => {
  try {
    const { plan = 'pro' } = req.body;
    if (!['pro', 'enterprise'].includes(plan)) {
      res.status(400).json({ success: false, error: 'Invalid plan' });
      return;
    }
    // Stub: return a pending state — real implementation plugs in here
    res.json({
      success: true,
      data: {
        status:      'payment_required',
        message:     'Payment integration not yet configured. Contact support to upgrade.',
        // Future: checkoutUrl, sessionId, etc.
        billingReady: false,
      },
    });
  } catch (e) { next(e); }
});

/**
 * POST /users/admin/set-plan  (internal — requires ADMIN_SECRET header)
 * Lets you manually set a user's plan without a payment provider.
 * Useful for beta testers, lifetime deals, manual activation.
 */
usersRouter.post('/admin/set-plan', async (req: AuthRequest, res, next) => {
  try {
    const adminSecret = process.env.ADMIN_SECRET;
    if (!adminSecret || req.headers['x-admin-secret'] !== adminSecret) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }
    const { userId, plan, subscriptionStatus = 'active', planExpiresAt = null } = req.body;
    if (!userId || !plan) {
      res.status(400).json({ success: false, error: 'userId and plan required' });
      return;
    }
    await db.query(
      `UPDATE users
       SET plan                = $2,
           subscription_status = $3,
           plan_expires_at     = $4,
           updated_at          = now()
       WHERE id = $1`,
      [userId, plan, subscriptionStatus, planExpiresAt],
    );
    res.json({ success: true, message: `Plan updated to ${plan}` });
  } catch (e) { next(e); }
});
