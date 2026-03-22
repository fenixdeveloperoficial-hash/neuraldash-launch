import { type Request, type Response, type NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public code?: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Zod validation errors
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
    return;
  }

  // Known application errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
      code:  err.code,
    });
    return;
  }

  // PostgreSQL errors
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const pgErr = err as { code: string; detail?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({ success: false, error: 'Duplicate entry', code: 'DUPLICATE' });
      return;
    }
    if (pgErr.code === '23503') {
      res.status(400).json({ success: false, error: 'Referenced record not found', code: 'FK_VIOLATION' });
      return;
    }
  }

  // Unknown errors
  console.error('[Error]', err);
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : String(err),
  });
}
