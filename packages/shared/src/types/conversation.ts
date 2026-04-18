import type { ConversationType, MemberRole } from '../constants';

export interface Conversation {
  id: string;
  type: ConversationType;
  name?: string;             // Required for group/broadcast/ajo
  avatarUrl?: string;
  description?: string;
  createdBy: string;
  memberCount: number;
  lastMessageAt?: Date;
  createdAt: Date;
}

export interface ConversationMember {
  conversationId: string;
  userId: string;
  role: MemberRole;
  joinedAt: Date;
  mutedUntil?: Date;
}

export interface ConversationPreview extends Conversation {
  lastMessagePreview?: string;   // Decrypted client-side only
  unreadCount: number;
  members: ConversationMember[];
}
