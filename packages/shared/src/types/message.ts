import type { MessageType } from '../constants';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: MessageType;
  ciphertext: string;        // Always encrypted — server never sees plaintext
  replyToId?: string;
  forwardedFromId?: string;
  status: MessageStatus;
  reactions: MessageReaction[];
  deletedForMe: boolean;
  deletedForEveryone: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageReaction {
  emoji: string;
  userId: string;
  createdAt: Date;
}

// Socket event payloads are in types/socket.ts to avoid circular imports
