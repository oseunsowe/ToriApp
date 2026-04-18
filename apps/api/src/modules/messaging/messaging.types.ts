/**
 * Socket event contracts for the API server.
 * Re-exported from @toriapp/shared — single source of truth.
 */
export type {
  ClientToServerEvents,
  ServerToClientEvents,
  WireMessage,
  MessageSendPayload,
  MessageStatusUpdate,
  UserPresencePayload,
  PaymentReceivedPayload,
  AckResponse,
} from '@toriapp/shared';

// ─── Server-internal types (not shared with mobile) ─────────────────────────

export interface SocketData {
  userId: string;
  deviceFingerprint: string;
}
