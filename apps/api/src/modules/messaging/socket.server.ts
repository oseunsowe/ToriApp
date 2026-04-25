import { Server as SocketServer } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Server as HttpServer } from 'http';
import Redis from 'ioredis';
import { verifyToken } from '../auth/auth.service';
import * as svc from './messaging.service';
import { notifyMessageReceived } from '../../services/notifications';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from './messaging.types';

// ─── Bootstrap ────────────────────────────────────────────────────────────────

export function createSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
    httpServer,
    {
      cors: {
        origin: process.env.ALLOWED_ORIGINS?.split(',') ?? ['http://localhost:3000'],
        credentials: true,
      },
      pingTimeout: 40_000,
      pingInterval: 30_000,
      transports: ['websocket', 'polling'],
    }
  );

  // ─── Redis adapter for horizontal scaling ──────────────────────────────────
  // Two separate Redis clients required by @socket.io/redis-adapter
  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  const pubClient = new Redis(redisUrl);
  const subClient = pubClient.duplicate();

  Promise.all([pubClient.ping(), subClient.ping()]).then(() => {
    io.adapter(createAdapter(pubClient, subClient));
    console.log('[Socket.io] Redis adapter attached');
  });

  // ─── JWT authentication middleware ─────────────────────────────────────────
  io.use((socket, next) => {
    const token =
      (socket.handshake.auth.token as string) ??
      socket.handshake.headers['authorization']?.replace('Bearer ', '');

    if (!token) {
      return next(new Error('AUTH_REQUIRED'));
    }
    try {
      const payload = verifyToken(token);
      if (payload.type !== 'access') throw new Error('Wrong token type');
      socket.data.userId = payload.sub as string;
      socket.data.deviceFingerprint =
        (socket.handshake.auth.deviceFingerprint as string) ?? 'unknown';
      next();
    } catch {
      next(new Error('INVALID_TOKEN'));
    }
  });

  // ─── Connection handler ────────────────────────────────────────────────────
  io.on('connection', async (socket) => {
    const userId = socket.data.userId;
    console.log(`[Socket] Connected: ${userId} (${socket.id})`);

    // Join a personal room (for direct notifications to this user)
    socket.join(`user:${userId}`);

    // Join all conversation rooms this user belongs to
    try {
      const conversationIds = await svc.getUserConversationIds(userId);
      for (const cid of conversationIds) {
        socket.join(`conv:${cid}`);
      }
    } catch (err) {
      console.error(`[Socket] Failed to join rooms for ${userId}:`, err);
    }

    // Mark user as online + broadcast to contacts
    await svc.setOnline(userId);
    socket.broadcast.emit('user:presence', { userId, isOnline: true });

    // Flush pending offline messages
    const queued = await svc.flushOfflineQueue(userId);
    for (const msg of queued) {
      socket.emit('message:new', msg);
    }

    // ─── Events ──────────────────────────────────────────────────────────────

    /**
     * message:send — client sends pre-encrypted ciphertext.
     * Server persists it and fans out to all conversation members.
     */
    socket.on('message:send', async (payload, ack) => {
      try {
        const message = await svc.persistMessage(payload, userId);

        // Fan out to all sockets in the conversation room
        io.to(`conv:${payload.conversationId}`).emit('message:new', message);

        // For members who are offline, enqueue for later delivery
        const members = await getMemberIds(payload.conversationId);
        const onlineChecks = await Promise.all(members.map((uid) => svc.isOnline(uid)));
        const offlineMembers = members.filter((_, i) => !onlineChecks[i] && members[i] !== userId);
        await Promise.all(offlineMembers.map((uid) => svc.enqueueOffline(uid, message)));

        // Send push notifications to offline members (non-blocking)
        const senderInfo = await svc.getSenderInfo(userId);
        offlineMembers.forEach((memberId) => {
          notifyMessageReceived(
            memberId,
            senderInfo.displayName,
            message.plaintext || '[Encrypted message]',
            payload.conversationId
          ).catch(err => console.error('[Notifications] Push send failed:', err));
        });

        // Ack to sender with server-assigned message ID
        ack({ ok: true, messageId: message.id });

        // Notify sender's other devices too
        socket.to(`user:${userId}`).emit('message:new', message);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to send message.';
        ack({ ok: false, error: msg });
      }
    });

    /**
     * message:delivered — recipient acknowledges receipt.
     * Server broadcasts status update to sender.
     */
    socket.on('message:delivered', async ({ messageId, conversationId }) => {
      try {
        const update = await svc.markDelivered(messageId, userId);
        io.to(`conv:${conversationId}`).emit('message:status', update);
      } catch {
        // Non-fatal — delivery receipts are best-effort
      }
    });

    /**
     * message:read — debounced by client (500ms before emitting).
     * Marks all messages up to lastReadMessageId as read.
     */
    socket.on('message:read', async ({ conversationId, lastReadMessageId }) => {
      try {
        const update = await svc.markRead(conversationId, lastReadMessageId, userId);
        // Only notify the senders in this conversation (not the reader)
        socket.to(`conv:${conversationId}`).emit('message:status', update);
      } catch {
        // Non-fatal
      }
    });

    /**
     * typing:start / typing:stop — never persisted to DB.
     * Relay to conversation room excluding sender.
     */
    socket.on('typing:start', ({ conversationId }) => {
      socket.to(`conv:${conversationId}`).emit('typing:start', { userId, conversationId });
    });

    socket.on('typing:stop', ({ conversationId }) => {
      socket.to(`conv:${conversationId}`).emit('typing:stop', { userId, conversationId });
    });

    /**
     * message:ack — client acknowledges receipt of a delivered message.
     * Triggers delivered status update to sender.
     */
    socket.on('message:ack', async ({ messageId, conversationId }) => {
      try {
        const update = await svc.markDelivered(messageId, userId);
        io.to(`conv:${conversationId}`).emit('message:status', update);
      } catch {
        // Non-fatal
      }
    });

    /**
     * presence:heartbeat — keeps the presence key alive in Redis.
     * Client sends every 30s; server key TTL is 35s.
     */
    socket.on('presence:heartbeat', async () => {
      await svc.setOnline(userId);
    });

    // ─── Disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', async (reason) => {
      console.log(`[Socket] Disconnected: ${userId} — reason: ${reason}`);
      // Only mark offline if this is the user's last connected socket
      const userSockets = await io.in(`user:${userId}`).fetchSockets();
      if (userSockets.length === 0) {
        await svc.setOffline(userId);
        const lastSeen = await svc.getLastSeen(userId);
        socket.broadcast.emit('user:presence', {
          userId,
          isOnline: false,
          lastSeen: lastSeen ?? undefined,
        });
      }
    });
  });

  return io;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

import { db, conversationMembers } from '../../db';
import { eq } from 'drizzle-orm';

async function getMemberIds(conversationId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(eq(conversationMembers.conversationId, conversationId));
  return rows.map((r) => r.userId);
}
