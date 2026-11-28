import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { verifyAuthToken } from '../middleware/auth.ts';
import type {
  RealtimeNotificationEvent,
  UserProfile,
  UserRole,
} from '../types/dgi.ts';

interface ConnectedClient {
  ws: WebSocket;
  user: UserProfile | null;
  isAlive: boolean;
  authTimer: NodeJS.Timeout | null;
}

const clients = new Set<ConnectedClient>();

function matchesAgentScope(
  user: UserProfile,
  scope?: { driId?: string; diwId?: string; unitId?: string },
): boolean {
  if (user.role === 'admin' || user.role === 'dg') return true;
  if (user.role !== 'agent') return false;
  if (!scope) return true;
  if (user.unitId && scope.unitId) return user.unitId === scope.unitId;
  if (user.diwId && scope.diwId) return user.diwId === scope.diwId;
  if (user.driId && scope.driId) return user.driId === scope.driId;
  return !user.unitId && !user.diwId && !user.driId;
}

export function createNotificationEvent(
  params: Omit<RealtimeNotificationEvent, 'id' | 'createdAt'>,
): RealtimeNotificationEvent {
  return {
    id: `evt-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    createdAt: Date.now(),
    ...params,
  };
}

export function updateConnectedUserSession(updatedUser: UserProfile): void {
  for (const client of clients) {
    if (client.user && client.user.uid === updatedUser.uid) {
      client.user = updatedUser;
    }
  }
}

export function publishRealtimeNotification(
  event: RealtimeNotificationEvent,
  options?: {
    targetUid?: string;
    roles?: UserRole[];
    scope?: { driId?: string; diwId?: string; unitId?: string };
    excludeActorUid?: string;
  },
): void {
  const payload = JSON.stringify({
    type: 'notification',
    event,
  });

  for (const client of clients) {
    if (client.ws.readyState !== WebSocket.OPEN || !client.user) continue;

    if (options?.excludeActorUid && client.user.uid === options.excludeActorUid) {
      continue;
    }

    if (options?.targetUid) {
      if (client.user.uid !== options.targetUid) continue;
    } else {
      if (!client.user.active || client.user.role === 'pending') continue;
      if (options?.roles && !options.roles.includes(client.user.role)) continue;
      if (options?.scope && !matchesAgentScope(client.user, options.scope)) continue;
    }

    try {
      client.ws.send(payload);
    } catch (err) {
      console.error('WebSocket send failed:', err);
    }
  }
}

export function attachNotificationWebSocket(server: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const parsedUrl = new URL(request.url || '/', `http://${host}`);
      if (parsedUrl.pathname !== '/ws/notifications') {
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      user: null,
      isAlive: true,
      authTimer: setTimeout(() => {
        if (!client.user && ws.readyState === WebSocket.OPEN) {
          ws.close(4401, 'Authentication timeout');
        }
      }, 8000),
    };

    clients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', async (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 8192) return;
        const msg = JSON.parse(text) as { type?: string; token?: string };

        if (msg.type === 'ping') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'pong' }));
          }
          return;
        }

        if (msg.type === 'auth' && typeof msg.token === 'string') {
          const user = await verifyAuthToken(msg.token.trim());
          if (!user) {
            ws.close(4401, 'Invalid session token');
            return;
          }
          client.user = user;
          if (client.authTimer) {
            clearTimeout(client.authTimer);
            client.authTimer = null;
          }
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'auth:ok', uid: user.uid, role: user.role }));
          }
        }
      } catch {
        // Ignore malformed frames
      }
    });

    const cleanup = () => {
      if (client.authTimer) {
        clearTimeout(client.authTimer);
        client.authTimer = null;
      }
      clients.delete(client);
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  const heartbeat = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        client.ws.terminate();
        clients.delete(client);
        continue;
      }
      client.isAlive = false;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.ping();
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });
}
