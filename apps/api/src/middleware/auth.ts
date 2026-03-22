import { type Request, type Response, type NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

// ─── JWT helpers ──────────────────────────────────────────────────────────────
export const jwtUtils = {
  signAccess: (userId: string, email: string) =>
    jwt.sign({ sub: userId, email }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions),

  signRefresh: (userId: string) =>
    jwt.sign({ sub: userId }, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as jwt.SignOptions),

  verifyAccess: (token: string) =>
    jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload,

  verifyRefresh: (token: string) =>
    jwt.verify(token, env.JWT_REFRESH_SECRET) as jwt.JwtPayload,
};

// ─── Auth middleware ──────────────────────────────────────────────────────────
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Authorization header missing' });
    return;
  }

  const token = header.slice(7);
  try {
    const payload = jwtUtils.verifyAccess(token);
    req.userId    = payload.sub as string;
    req.userEmail = payload.email as string;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({ success: false, error: 'Token expired', code: 'TOKEN_EXPIRED' });
    } else {
      res.status(401).json({ success: false, error: 'Invalid token' });
    }
  }
}

// ─── Optional auth (for public dashboard endpoints) ──────────────────────────
export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = jwtUtils.verifyAccess(header.slice(7));
      req.userId    = payload.sub as string;
      req.userEmail = payload.email as string;
    } catch {
      // Ignore — user just won't have userId set
    }
  }
  next();
}
