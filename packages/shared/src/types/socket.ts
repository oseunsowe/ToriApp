/**
 * Socket.io event contracts shared between API and mobile.
 * Both sides import from here — single source of truth.
 */
import type { MessageType } from '../constants';

// ─── Client → Server events ───────────────────────────────────────────────────

export interface ClientToServerEvents {
  'message:send': (payload: MessageSendPayload, ack: (res: AckResponse) => void) => void;
  'message:ack': (payload: { messageId: string; conversationId: string }) => void;
  'message:delivered': (payload: { messageId: string; conversationId: string }) => void;
  'message:read': (payload: { conversationId: string; lastReadMessageId: string }) => void;
  'typing:start': (payload: { conversationId: string }) => void;
  'typing:stop': (payload: { conversationId: string }) => void;
  'presence:heartbeat': () => void;
}

// ─── Server → Client events ───────────────────────────────────────────────────

export interface ServerToClientEvents {
  'message:new': (message: WireMessage) => void;
  'message:status': (update: MessageStatusUpdate) => void;
  'message:deleted_for_everyone': (payload: { messageId: string; conversationId: string }) => void;
  'message:reaction': (payload: { messageId: string; conversationId: string; emoji: string; userId: string }) => void;
  'message:reaction_removed': (payload: { messageId: string; conversationId: string; userId: string }) => void;
  'typing:start': (payload: { conversationId: string; userId: string }) => void;
  'typing:stop': (payload: { conversationId: string; userId: string }) => void;
  'user:presence': (payload: UserPresencePayload) => void;
  'payment:received': (payload: PaymentReceivedPayload) => void;
  'error': (err: { code: string; message: string }) => void;
}

// ─── Wire message (server-emitted) ───────────────────────────────────────────

export interface WireMessage {
  id: string;
  localId: string;           // Echoed back for optimistic UI reconciliation
  conversationId: string;
  senderId: string;
  type: MessageType;
  ciphertext: string;        // Server never decrypts this
  replyToId?: string;
  forwardedFromId?: string;  // Set when message was forwarded
  reactions?: Array<{ emoji: string; userId: string }>;
  deletedForEveryone: boolean;
  createdAt: string;         // ISO string
}

// ─── Status update ────────────────────────────────────────────────────────────

export interface MessageStatusUpdate {
  messageId: string;
  conversationId: string;
  status: 'sent' | 'delivered' | 'read';
  updatedAt: string;
}

// ─── Client → Server send payload ────────────────────────────────────────────

export interface MessageSendPayload {
  localId: string;           // Client UUID for optimistic dedup
  conversationId: string;
  ciphertext: string;
  type: MessageType;
  replyToId?: string;
}

// ─── Presence ─────────────────────────────────────────────────────────────────

export interface UserPresencePayload {
  userId: string;
  isOnline: boolean;
  lastSeen?: string;         // ISO string; omitted if user hides last seen
}

// ─── Payments ─────────────────────────────────────────────────────────────────

export interface PaymentReceivedPayload {
  transactionId: string;
  conversationId: string;
  amountKobo: number;
  senderId: string;
  note?: string;
}

// ─── Ack ──────────────────────────────────────────────────────────────────────

export interface AckResponse {
  ok: boolean;
  messageId?: string;
  error?: string;
}
