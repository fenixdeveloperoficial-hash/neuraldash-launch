import { type Server as IOServer, type Socket } from 'socket.io';
import { jwtUtils } from '../middleware/auth';

interface AuthenticatedSocket extends Socket {
  userId?: string;
}

export function initWebSocket(io: IOServer): void {
  // Auth middleware for WS
  io.use((socket: AuthenticatedSocket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) { next(new Error('Authentication required')); return; }
    try {
      const payload  = jwtUtils.verifyAccess(String(token));
      socket.userId  = payload.sub as string;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`[WS] User ${socket.userId} connected`);

    // ─── Join dashboard room ──────────────────────────────────────────────
    socket.on('dashboard:join', (dashboardId: string) => {
      socket.join(`dashboard:${dashboardId}`);
      console.log(`[WS] User ${socket.userId} joined dashboard ${dashboardId}`);
    });

    socket.on('dashboard:leave', (dashboardId: string) => {
      socket.leave(`dashboard:${dashboardId}`);
    });

    // ─── Widget events ────────────────────────────────────────────────────
    socket.on('widget:moved', (data: { dashboardId: string; widgetId: string; x: number; y: number }) => {
      socket.to(`dashboard:${data.dashboardId}`).emit('widget:moved', {
        widgetId: data.widgetId,
        x:        data.x,
        y:        data.y,
        userId:   socket.userId,
      });
    });

    socket.on('widget:resized', (data: { dashboardId: string; widgetId: string; w: number; h: number }) => {
      socket.to(`dashboard:${data.dashboardId}`).emit('widget:resized', {
        widgetId: data.widgetId,
        w:        data.w,
        h:        data.h,
        userId:   socket.userId,
      });
    });

    // ─── Cell update ──────────────────────────────────────────────────────
    socket.on('cell:updated', (data: { dashboardId: string; datasetId: string; row: number; col: string; value: unknown }) => {
      socket.to(`dashboard:${data.dashboardId}`).emit('cell:updated', {
        datasetId: data.datasetId,
        row:       data.row,
        col:       data.col,
        value:     data.value,
        userId:    socket.userId,
      });
    });

    // ─── Cursor presence ──────────────────────────────────────────────────
    socket.on('cursor:move', (data: { dashboardId: string; x: number; y: number }) => {
      socket.to(`dashboard:${data.dashboardId}`).emit('cursor:move', {
        userId: socket.userId,
        x:      data.x,
        y:      data.y,
      });
    });

    socket.on('disconnect', () => {
      console.log(`[WS] User ${socket.userId} disconnected`);
    });
  });
}

// Broadcast rule trigger from server-side rule engine
export function broadcastRuleTrigger(
  io: IOServer,
  dashboardId: string,
  ruleId: string,
  widgetId: string,
  message: string
): void {
  io.to(`dashboard:${dashboardId}`).emit('rule:triggered', { ruleId, widgetId, message });
}
