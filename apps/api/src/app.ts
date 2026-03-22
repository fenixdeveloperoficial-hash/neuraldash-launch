import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import { authRouter }       from './modules/auth/auth.router';
import { dashboardsRouter } from './modules/dashboards/dashboards.router';
import { widgetsRouter }    from './modules/widgets/widgets.router';
import { datasetsRouter }   from './modules/datasets/datasets.router';
import { rulesRouter }      from './modules/rules/rules.router';
import { templatesRouter }  from './modules/templates/templates.router';
import { exportsRouter }    from './modules/exports/exports.router';
import { usersRouter }      from './modules/users/users.router';
import { publicRouter }     from './modules/dashboards/public.router';
import { errorHandler }     from './middleware/errorHandler';
import { env }              from './config/env';

export function createApp() {
  const app = express();

  // ─── Security ────────────────────────────────────────────────────────────
  app.use(helmet({
    contentSecurityPolicy: false, // relaxed for API
    crossOriginEmbedderPolicy: false,
  }));

  app.use(cors({
    origin:      env.CORS_ORIGINS.split(',').map((o) => o.trim()),
    credentials: true,
    methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }));

  // ─── Rate limiting ────────────────────────────────────────────────────────
  app.use('/api/v1/auth', rateLimit({
    windowMs: 60 * 1000,
    max:      15,
    message:  { success: false, error: 'Too many auth requests. Try again later.' },
  }));

  app.use('/api', rateLimit({
    windowMs: 60 * 1000,
    max:      300,
    message:  { success: false, error: 'Rate limit exceeded.' },
  }));

  // ─── Middleware ───────────────────────────────────────────────────────────
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // ─── Health check ─────────────────────────────────────────────────────────
  app.get('/health', (_, res) => {
    res.json({ status: 'ok', ts: new Date().toISOString(), version: '1.0.0' });
  });

  // ─── Routes ───────────────────────────────────────────────────────────────
  app.use('/api/v1/auth',       authRouter);
  app.use('/api/v1/dashboards', dashboardsRouter);
  app.use('/api/v1/widgets',    widgetsRouter);
  app.use('/api/v1/datasets',   datasetsRouter);
  app.use('/api/v1/rules',      rulesRouter);
  app.use('/api/v1/templates',  templatesRouter);
  app.use('/api/v1/exports',    exportsRouter);
  app.use('/api/v1/users',      usersRouter);
  app.use('/api/v1/public',     publicRouter);

  // ─── 404 ─────────────────────────────────────────────────────────────────
  app.use((_, res) => {
    res.status(404).json({ success: false, error: 'Route not found' });
  });

  // ─── Error handler ────────────────────────────────────────────────────────
  app.use(errorHandler);

  return app;
}
