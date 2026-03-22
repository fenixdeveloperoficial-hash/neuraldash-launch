import { type Request, type Response, type NextFunction } from 'express';
import { type ZodSchema } from 'zod';

export function validate(schema: ZodSchema, target: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: result.error.errors.map((e) => ({
          path:    e.path.join('.'),
          message: e.message,
        })),
      });
      return;
    }
    req[target] = result.data;
    next();
  };
}
