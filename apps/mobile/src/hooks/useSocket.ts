/**
 * useSocket — Socket.io connection lifecycle hook
 *
 * - Connects with JWT auth token from authStore
 * - Wires all ServerToClientEvents into chatStore / authStore
 * - Auto-reconnect handled by socket.io-client
 * - Call once from the root layout after authentication
 */
import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
} from '@toriapp/shared';

const SOCKET_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://192.168.18.7:3000';

type ToriSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

// Module-level singleton — one socket for the whole app lifetime
let socket: ToriSocket | null = null;

export function getSocket(): ToriSocket | null {
  return socket;
}

export function useSocket() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const connectedRef = useRef(false);

  const {
    addMessage,
    updateMessageStatus,
    deleteMessageLocally,
    addReaction,
    removeReaction,
    setTyping,
    upsertConversation,
  } = useChatStore.getState();

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      // Disconnect if token disappears (logout)
      if (socket) {
        socket.disconnect();
        socket = null;
        connectedRef.current = false;
      }
      return;
    }

    if (connectedRef.current) return;

    // ── Create socket ──────────────────────────────────────────────────────────
    socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity,
    }) as ToriSocket;

    connectedRef.current = true;

    // ── Lifecycle ──────────────────────────────────────────────────────────────
    socket.on('connect', () => {
      // Connection restored — socket server flushes offline queue automatically
    });

    socket.on('disconnect', () => {
      connectedRef.current = false;
    });

    socket.on('connect_error', () => {
      connectedRef.current = false;
    });

    // ── Incoming message ───────────────────────────────────────────────────────
    socket.on('message:new', (wire) => {
      addMessage({
        id: wire.id,
        localId: wire.id,
        conversationId: wire.conversationId,
        senderId: wire.senderId,
        type: wire.type,
        // Note: ciphertext is decrypted by useMessages hook before display
        text: wire.ciphertext,
        replyToId: wire.replyToId,
        status: 'delivered',
        createdAt: new Date(wire.createdAt),
        reactions: [],
        deletedForMe: false,
        deletedForEveryone: false,
      });

      // Bump conversation preview
      upsertConversation({
        id: wire.conversationId,
        type: 'direct',
        name: '', // populated by chat store
        lastMessageText: '🔒 Encrypted message',
        lastMessageAt: new Date(wire.createdAt),
        unreadCount: 1,
      });
    });

    // ── Status updates ─────────────────────────────────────────────────────────
    socket.on('message:status', (update) => {
      updateMessageStatus(update.conversationId, update.messageId, update.status as any);
    });

    // ── Deletions ──────────────────────────────────────────────────────────────
    socket.on('message:deleted_for_everyone', ({ messageId, conversationId }) => {
      // Server nulled ciphertext — show tombstone
      useChatStore.setState((s) => {
        const msgs = s.messages[conversationId]?.map((m) =>
          m.id === messageId ? { ...m, deletedForEveryone: true, text: undefined } : m
        );
        if (!msgs) return s;
        return { messages: { ...s.messages, [conversationId]: msgs } };
      });
    });

    // ── Reactions ─────────────────────────────────────────────────────────────
    socket.on('message:reaction', ({ messageId, conversationId, emoji, userId }) => {
      addReaction(conversationId, messageId, emoji, userId);
    });

    socket.on('message:reaction_removed', ({ messageId, conversationId, userId }) => {
      removeReaction(conversationId, messageId, userId);
    });

    // ── Typing ────────────────────────────────────────────────────────────────
    socket.on('typing:start', ({ conversationId, userId }) => {
      setTyping(conversationId, userId, true);
    });

    socket.on('typing:stop', ({ conversationId, userId }) => {
      setTyping(conversationId, userId, false);
    });

    // ── Presence ──────────────────────────────────────────────────────────────
    socket.on('user:presence', ({ userId, isOnline, lastSeen }) => {
      useChatStore.setState((s) => {
        const convos = s.conversations.map((c) => {
          if (c.type === 'direct' && c.id.includes(userId)) {
            return { ...c, isOnline };
          }
          return c;
        });
        return { conversations: convos };
      });
      // lastSeen handled by usePresence hook if needed
      void lastSeen;
    });

    // ── Payment received ──────────────────────────────────────────────────────
    socket.on('payment:received', (payload) => {
      // Wallet store update happens via API refetch; just add a message bubble
      addMessage({
        id: `pay_${payload.transactionId}`,
        localId: `pay_${payload.transactionId}`,
        conversationId: payload.conversationId,
        senderId: payload.senderId,
        type: 'payment',
        text: String(payload.amountKobo),
        status: 'delivered',
        createdAt: new Date(),
        reactions: [],
        deletedForMe: false,
        deletedForEveryone: false,
      });
    });

    return () => {
      socket?.disconnect();
      socket = null;
      connectedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, accessToken]);
}

// ── Helpers for sending events ────────────────────────────────────────────────

export function emitTypingStart(conversationId: string) {
  socket?.emit('typing:start', { conversationId });
}

export function emitTypingStop(conversationId: string) {
  socket?.emit('typing:stop', { conversationId });
}

export function emitMessageAck(messageId: string, conversationId: string) {
  socket?.emit('message:ack', { messageId, conversationId });
}
