import { createServer } from 'http';
import { Server as IOServer } from 'socket.io';
import fs from 'fs';
import { createApp }    from './app';
import { env }          from './config/env';
import { db }           from './config/database';
import { initWebSocket } from './services/websocket';

async function bootstrap() {
  // ─── Ensure upload directory exists (required for CSV imports) ───────────
  try {
    fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
  } catch (err) {
    console.error(`❌  Cannot create UPLOAD_DIR at ${env.UPLOAD_DIR}:`, err);
    process.exit(1);
  }

  // ─── Test DB connection ───────────────────────────────────────────────────
  try {
    await db.query('SELECT 1');
    console.log('✅  PostgreSQL connected');
  } catch (err) {
    console.error('❌  PostgreSQL connection failed:', err);
    console.error('    Make sure PostgreSQL is running and DATABASE_URL is correct.');
    console.error('    Quick start: docker compose up postgres -d');
    process.exit(1);
  }

  const app    = createApp();
  const server = createServer(app);

  // ─── Socket.IO ─────────────────────────────────────────────────────────
  const io = new IOServer(server, {
    cors: {
      origin:      env.CORS_ORIGINS.split(','),
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  initWebSocket(io);

  server.listen(env.PORT, () => {
    console.log(`🚀  NeuralDash API → http://localhost:${env.PORT}`);
    console.log(`📡  WebSocket server ready`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\n⏳  Shutting down gracefully…');
    server.close(() => process.exit(0));
    await db.end();
  };
  process.on('SIGINT',  shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap();
