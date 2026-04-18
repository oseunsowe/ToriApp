import { create } from 'zustand';
import type { MessageType } from '@toriapp/shared';

export interface LocalMessage {
  id: string;
  localId: string;
  conversationId: string;
  senderId: string;
  type: MessageType;
  // Plaintext — decrypted on-device. NEVER sent to server in plaintext.
  text?: string;
  mediaUrl?: string;
  thumbnailUrl?: string;
  replyToId?: string;
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  createdAt: Date;
  reactions: { emoji: string; userId: string }[];
  deletedForMe: boolean;
  deletedForEveryone: boolean;
}

export interface ConversationPreview {
  id: string;
  type: 'direct' | 'group' | 'broadcast' | 'ajo';
  name: string;
  avatarUrl?: string;
  lastMessageText?: string;
  lastMessageAt?: Date;
  unreadCount: number;
  isOnline?: boolean;
}

interface ChatState {
  conversations: ConversationPreview[];
  // Map: conversationId → ordered messages (newest last)
  messages: Record<string, LocalMessage[]>;
  // Map: conversationId → Set of userIds currently typing
  typingUsers: Record<string, Set<string>>;
  activeConversationId: string | null;

  // Actions
  setConversations: (convos: ConversationPreview[]) => void;
  upsertConversation: (convo: ConversationPreview) => void;
  setActiveConversation: (id: string | null) => void;

  addMessage: (msg: LocalMessage) => void;
  updateMessageStatus: (conversationId: string, messageId: string, status: LocalMessage['status']) => void;
  deleteMessageLocally: (conversationId: string, messageId: string) => void;
  addReaction: (conversationId: string, messageId: string, emoji: string, userId: string) => void;
  removeReaction: (conversationId: string, messageId: string, userId: string) => void;

  setTyping: (conversationId: string, userId: string, isTyping: boolean) => void;
  markConversationRead: (conversationId: string) => void;
  removeConversation: (conversationId: string) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  messages: {},
  typingUsers: {},
  activeConversationId: null,

  setConversations: (conversations) => set({ conversations }),

  upsertConversation: (convo) =>
    set((s) => {
      const idx = s.conversations.findIndex((c) => c.id === convo.id);
      const next = [...s.conversations];
      if (idx >= 0) next[idx] = convo;
      else next.unshift(convo);
      // Keep sorted by lastMessageAt desc
      next.sort((a, b) =>
        (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0)
      );
      return { conversations: next };
    }),

  setActiveConversation: (id) => set({ activeConversationId: id }),

  addMessage: (msg) =>
    set((s) => {
      const existing = s.messages[msg.conversationId] ?? [];
      // Deduplicate by localId (optimistic update reconciliation)
      const idx = existing.findIndex((m) => m.localId === msg.localId);
      const next = [...existing];
      if (idx >= 0) next[idx] = msg;
      else next.push(msg);
      return { messages: { ...s.messages, [msg.conversationId]: next } };
    }),

  updateMessageStatus: (conversationId, messageId, status) =>
    set((s) => {
      const msgs = s.messages[conversationId]?.map((m) =>
        m.id === messageId || m.localId === messageId ? { ...m, status } : m
      );
      if (!msgs) return s;
      return { messages: { ...s.messages, [conversationId]: msgs } };
    }),

  deleteMessageLocally: (conversationId, messageId) =>
    set((s) => {
      const msgs = s.messages[conversationId]?.map((m) =>
        m.id === messageId ? { ...m, deletedForMe: true } : m
      );
      if (!msgs) return s;
      return { messages: { ...s.messages, [conversationId]: msgs } };
    }),

  addReaction: (conversationId, messageId, emoji, userId) =>
    set((s) => {
      const msgs = s.messages[conversationId]?.map((m) => {
        if (m.id !== messageId) return m;
        const reactions = m.reactions.filter((r) => r.userId !== userId);
        return { ...m, reactions: [...reactions, { emoji, userId }] };
      });
      if (!msgs) return s;
      return { messages: { ...s.messages, [conversationId]: msgs } };
    }),

  removeReaction: (conversationId, messageId, userId) =>
    set((s) => {
      const msgs = s.messages[conversationId]?.map((m) => {
        if (m.id !== messageId) return m;
        return { ...m, reactions: m.reactions.filter((r) => r.userId !== userId) };
      });
      if (!msgs) return s;
      return { messages: { ...s.messages, [conversationId]: msgs } };
    }),

  setTyping: (conversationId, userId, isTyping) =>
    set((s) => {
      const current = new Set(s.typingUsers[conversationId]);
      if (isTyping) current.add(userId);
      else current.delete(userId);
      return { typingUsers: { ...s.typingUsers, [conversationId]: current } };
    }),

  markConversationRead: (conversationId) =>
    set((s) => {
      const convos = s.conversations.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
      );
      return { conversations: convos };
    }),

  removeConversation: (conversationId) =>
    set((s) => ({
      conversations: s.conversations.filter((c) => c.id !== conversationId),
      messages: Object.fromEntries(
        Object.entries(s.messages).filter(([id]) => id !== conversationId)
      ),
    })),
}));
