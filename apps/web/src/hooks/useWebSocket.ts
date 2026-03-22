import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useDashboardStore } from '@/stores';
import toast from 'react-hot-toast';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

let socketSingleton: Socket | null = null;

function getSocket(): Socket {
  if (!socketSingleton || !socketSingleton.connected) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('nd_access') : null;
    socketSingleton = io(WS_URL, {
      auth:       { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay:    2000,
    });
  }
  return socketSingleton;
}

export function useWebSocket(dashboardId: string | undefined) {
  const { updateWidget } = useDashboardStore();
  const socketRef        = useRef<Socket | null>(null);

  useEffect(() => {
    if (!dashboardId) return;

    const socket = getSocket();
    socketRef.current = socket;

    socket.emit('dashboard:join', dashboardId);

    // ─── Incoming events ─────────────────────────────────────────────────
    const onWidgetMoved = ({ widgetId, x, y }: { widgetId: string; x: number; y: number }) => {
      updateWidget(widgetId, { position: { ...useDashboardStore.getState().widgets.find((w) => w.id === widgetId)?.position!, x, y } });
    };

    const onWidgetResized = ({ widgetId, w, h }: { widgetId: string; w: number; h: number }) => {
      updateWidget(widgetId, { position: { ...useDashboardStore.getState().widgets.find((ww) => ww.id === widgetId)?.position!, w, h } });
    };

    const onRuleTriggered = ({ message, widgetId }: { ruleId: string; widgetId: string; message: string }) => {
      toast(message || 'Rule triggered', {
        icon: '⚡',
        duration: 5000,
        style: {
          background: 'var(--nd-panel)',
          color:      'var(--nd-text)',
          border:     '1px solid var(--nd-warning)',
        },
      });
    };

    socket.on('widget:moved',    onWidgetMoved);
    socket.on('widget:resized',  onWidgetResized);
    socket.on('rule:triggered',  onRuleTriggered);

    return () => {
      socket.emit('dashboard:leave', dashboardId);
      socket.off('widget:moved',   onWidgetMoved);
      socket.off('widget:resized', onWidgetResized);
      socket.off('rule:triggered', onRuleTriggered);
    };
  }, [dashboardId, updateWidget]);

  // Helper: emit widget moved (call from canvas drag handler)
  function emitWidgetMoved(widgetId: string, x: number, y: number) {
    socketRef.current?.emit('widget:moved', { dashboardId, widgetId, x, y });
  }

  function emitWidgetResized(widgetId: string, w: number, h: number) {
    socketRef.current?.emit('widget:resized', { dashboardId, widgetId, w, h });
  }

  function emitCellUpdated(datasetId: string, row: number, col: string, value: unknown) {
    socketRef.current?.emit('cell:updated', { dashboardId, datasetId, row, col, value });
  }

  return { emitWidgetMoved, emitWidgetResized, emitCellUpdated };
}
